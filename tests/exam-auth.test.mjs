import test from 'node:test';
import assert from 'node:assert/strict';
import { createExamAuth } from '../src/lib/examAuth.ts';

const config = { url: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co', publishableKey: 'sb_publishable_test_value', path: '/exams_semestr1/dev/' };
const uiSession = { user: { id: 'local-user', email: 'tester@example.test' } };
const privateSession = { ...uiSession, access_token: 'fixture-only-not-a-real-token', refresh_token: 'fixture-refresh' };
const flush = () => new Promise(resolve => setImmediate(resolve));
function fixture(overrides = {}, cfg = config) {
  const calls = [];
  let handler;
  let unsubscribed = 0;
  let inits = 0;
  let receivedOptions;
  const provider = {
    getSession: async () => ({data:{session: privateSession}, error:null}),
    signInWithOtp: async x => { calls.push(['send',x]); return {error:null}; },
    verifyOtp: async x => { calls.push(['verify',x]); return {data:{session:privateSession},error:null}; },
    signOut: async x => { calls.push(['signout',x]); return {error:null}; },
    onAuthStateChange: fn => { handler=fn; return {data:{subscription:{unsubscribe(){unsubscribed++;}}}}; },
    ...overrides,
  };
  const api=createExamAuth(cfg, async options => { inits++; receivedOptions=options; return provider; });
  return {api,calls,emit(e,s){handler?.(e,s);},inits:()=>inits,unsubs:()=>unsubscribed,options:()=>receivedOptions};
}

test('disabled by default; no guest network initialization or fake session', async () => {
  const f=fixture({}, {});
  assert.equal(f.api.isConfigured(),false);
  assert.equal(await f.api.getSession(),null);
  const seen=[]; const off=f.api.subscribe(s=>seen.push(s)); await flush(); off();
  assert.deepEqual(seen,[null]);
  await assert.rejects(f.api.sendCode('a@example.test'),{code:'auth_not_configured'});
  assert.equal(f.inits(),0);
});
test('rejects private keys, legacy JWTs and malformed/unsafe endpoints', () => {
  for (const cfg of [{publishableKey:'sb_secret_test'},{publishableKey:'eyJ.fake.jwt'}, {url:'http://aaaaaaaaaaaaaaaaaaaa.supabase.co'}, {url:config.url+'.example.test'}, {url:config.url+'/unexpected'}, {url:'https://user:pass@aaaaaaaaaaaaaaaaaaaa.supabase.co'}]) {
    assert.equal(fixture({}, {...config,...cfg}).api.isConfigured(),false);
  }
});
test('SDK request shape: passwordless signup/login, leading-zero email OTP; no access/refresh tokens in return',async()=>{
  const f=fixture(); assert.equal(f.api.isConfigured(),true);
  await f.api.sendCode('  tester@example.test  ');
  assert.deepEqual(await f.api.verifyCode('tester@example.test','003021'),uiSession);
  assert.deepEqual(await f.api.getSession(),uiSession);
  assert.deepEqual(f.calls,[
    ['send',{email:'tester@example.test',options:{shouldCreateUser:true}}],
    ['verify',{email:'tester@example.test',token:'003021',type:'email'}]
  ]); assert.equal(f.inits(),1);
});
test('invalid input never reaches provider', async () => {
  const f=fixture();
  for (const invalid of ['','not-an-email','a @b.test','a@b@c.test']) await assert.rejects(f.api.sendCode(invalid),{code:'invalid_email'});
  for (const token of ['12345','1234567','12345a','00 001','１２３４５６']) await assert.rejects(f.api.verifyCode('a@example.test',token),{code:'invalid_code'});
  assert.equal(f.inits(),0);
});
test('verification cannot succeed if the server returned no actual session', async () => {
  const f=fixture({verifyOtp:async()=>({data:{session:null},error:null})});
  await assert.rejects(f.api.verifyCode('a@example.test','000001'),{code:'request_failed'});
});
test('errors map safely (no untrusted response detail showing an account or token)',async()=>{
  for (const [incoming,code] of [[{code:'otp_expired',status:403},'otp_expired'],[{status:429},'rate_limited'],[{name:'AuthRetryableFetchError'},'network_error'],[{code:'email_provider_disabled'},'auth_unavailable'],[{code:'other'},'request_failed']]){
    const f=fixture({verifyOtp:async()=>({error:{...incoming,message:'private server detail tester@example.test'},data:{session:null}})});
    await assert.rejects(f.api.verifyCode('a@example.test','000001'),e=>e.code===code&&!e.message.includes('tester@example.test')&&!e.message.includes('private server detail'));
  }
});
test('SDK subscription reflects login and logout, unsubscribes; queued notifications are discarded after unmount',async()=>{
  const f=fixture(); const seen=[]; const off=f.api.subscribe(s=>seen.push(s));
  await flush(); f.emit('SIGNED_IN',privateSession); f.emit('SIGNED_OUT',null);
  await flush(); f.emit('SIGNED_IN',privateSession); off(); await flush();
  assert.deepEqual(seen,[uiSession,null]); assert.equal(f.unsubs(),1);
});
test('unsubscribe before async initialization does not subscribe or notify after unmount',async()=>{
  const f=fixture(); const seen=[]; const off=f.api.subscribe(s=>seen.push(s)); off(); await flush(); f.emit('SIGNED_IN',privateSession); await flush(); assert.deepEqual(seen,[]); assert.equal(f.unsubs(),0);
});
test('browser-local signout never requests global device signout',async()=>{
  const f=fixture(); await f.api.signOut(); assert.deepEqual(f.calls,[['signout',{scope:'local'}]]);
});
test('storage namespace separates Tracker/shared origin, exam dev, exam main and Supabase project',async()=>{
  const f=fixture(); const stable=fixture({}, {...config,path:'/exams_semestr1/'}); const other=fixture({}, {...config,url:'https://bbbbbbbbbbbbbbbbbbbb.supabase.co/'});
  await Promise.all([f,stable,other].map(x=>x.api.getSession()));
  assert.match(f.options().storageKey,/^exams_semestr1:dev:/);
  assert.match(stable.options().storageKey,/^exams_semestr1:main:/);
  assert.equal(new Set([f,stable,other].map(x=>x.options().storageKey)).size,3);
  assert.equal(other.options().url,'https://bbbbbbbbbbbbbbbbbbbb.supabase.co');
});
test('pinned real SDK: mock HTTP only; OTP -> verify -> identity -> sign-out; never hits a database or real transport',async(t)=>{
  const seen=[];
  t.mock.method(globalThis,'fetch',async(input,init)=>{
    const request=new Request(input,init);
    const url=new URL(request.url);
    assert.equal(url.origin,config.url);
    assert.equal(request.method,'POST');
    assert.equal(request.headers.get('apikey'),config.publishableKey);
    const body=await request.text();
    const json=body?JSON.parse(body):{};
    seen.push([url.pathname,url.search,json]);
    if(url.pathname==='/auth/v1/otp') return Response.json({});
    if(url.pathname==='/auth/v1/verify') return Response.json({
      ...privateSession,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600
    });
    if(url.pathname==='/auth/v1/logout') return new Response(null,{status:204});
    throw new Error('Unapproved fake HTTP route');
  });
  const api=createExamAuth(config);
  assert.equal(await api.getSession(),null);
  await api.sendCode('tester@example.test');
  assert.deepEqual(await api.verifyCode('tester@example.test','003021'),uiSession);
  assert.deepEqual(await api.getSession(),uiSession);
  await api.signOut();
  assert.equal(await api.getSession(),null);
  assert.deepEqual(seen.map(([path])=>path),['/auth/v1/otp','/auth/v1/verify','/auth/v1/logout']);
  assert.equal(seen[0][2].email,'tester@example.test'); assert.equal(seen[0][2].create_user,true);
  assert.equal(seen[1][2].type,'email'); assert.equal(seen[1][2].token,'003021');
  assert.equal(seen[2][1],'?scope=local');
});
