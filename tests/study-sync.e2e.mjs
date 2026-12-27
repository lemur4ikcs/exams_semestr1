/** Run: npm run build; PLAYWRIGHT_PATH=/path/to/playwright CHROMIUM_PATH=/path/to/chromium node tests/study-sync.e2e.mjs
 * Test-only identities, local migrated PostgreSQL, simulated HTTP and OTP, and locally served production assets.
 * All network is intercepted; no real backend or real test account is touched.
 */
import assert from 'node:assert/strict';
import { makeSyncDb } from './sync-db.mjs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const origin = 'http://localhost:34343';
const lane = process.env.SYNC_LANE==='main' ? 'main' : 'dev';
const path = lane==='main' ? '/exams_semestr1/' : '/exams_semestr1/dev/';
const app = origin+path;
const dist = resolve(process.env.SYNC_DIST || 'dist');
const A = '27a013a8-88e6-42fb-9999-357847000001';
const B = '27a013a8-88e6-42fb-9999-357847000002';
const email = uid => 'qa-'+uid.slice(-3)+'@example.test';
const enc = input => Buffer.from(JSON.stringify(input)).toString('base64url');
function fixture(uid) {
  const expiry = Math.floor(Date.now()/1000)+3600;
  return { access_token:[enc({alg:'HS256',typ:'JWT'}),enc({sub:uid,aud:'authenticated',role:'authenticated',exp:expiry}),'synthetic'].join('.'),
    refresh_token:'refresh-qa-'+uid, expires_at:expiry, expires_in:3600, token_type:'bearer',
    user:{ id:uid, aud:'authenticated', role:'authenticated', email:email(uid), user_metadata:{}, app_metadata:{provider:'email'}, created_at:'2026-01-01T00:00:00Z' } };
}
const key = `exams_semestr1:${lane}:pztyzoslggeafzwgjrpx:auth-v1`;
const legacy = 'physics_exam_1sem_all58_learned_v1';
const field = id => 'physics:ticket:'+id;
const docs = new Map([[A, {[field(2)]:{v:'learned',t:3000,c:'fixture'}}],[B,{}]]);
const db = await makeSyncDb();
await db.sync(A,docs.get(A));
const hits=[];
const errors=[];
const transport=[];
const opened=[];
const checks=[];
let simulatedRpcFailure=false;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined, headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote','--disable-webgl','--disable-webgl2']});
const phoneBrowser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH}) : browser;
function check(name) { checks.push(name); console.log('PASS '+name); }
async function waitFor(fn, msg, max=24000) {
  const until=Date.now()+max; while(Date.now()<until){if(await fn())return; await new Promise(r=>setTimeout(r,80));}
  assert.fail('Timed out: '+msg);
}
try {
  function response(route,status,json) {
    return route.fulfill({ status, headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS',
      'access-control-allow-headers':route.request().headers()['access-control-request-headers']||'*','content-type':'application/json'},
      ...(status===204?{}:{body:JSON.stringify(json)}) });
  }
  async function context(viewport, mobile, uid, guestSeed) {
    const ctx = await (mobile ? phoneBrowser : browser).newContext({viewport,isMobile:mobile,hasTouch:mobile, serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.route('**/*',async r=>{
      const req=r.request(), u = new URL(req.url());
      transport.push(req.method()+' '+u.pathname);
      if(u.origin===origin){
        const relative=u.pathname.slice(path.length)||'index.html';
        if(!u.pathname.startsWith(path)||relative.includes('..'))return r.abort();
        try { const file=resolve(dist,relative); return await r.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)}); }
        catch(e) {transport.push(String(e));return r.fulfill({status:404});}
      }
      if(u.hostname!=='pztyzoslggeafzwgjrpx.supabase.co')return r.abort();
      if(req.method()==='OPTIONS')return response(r,204);
      const auth=req.headers().authorization;
      const user=[A,B].find(id=>'Bearer '+fixture(id).access_token===auth) || (()=>{try { return JSON.parse(Buffer.from(auth.split('.')[1],'base64url')).sub; } catch{return null;}})();
      const p=req.postDataJSON();
      if(u.pathname==='/rest/v1/rpc/exam_sync_v1'){
        hits.push({user, id:p.p_user_id, changes:p.p_changes});
        if(![A,B].includes(user)||user!==p.p_user_id)return response(r,403,{message:'wrong synthetic identity',code:'42501'});
        if(simulatedRpcFailure)return response(r,503,{message:'synthetic temporary failure'});
        try {
          const doc = await db.sync(user,p.p_changes,p.p_user_id);
          docs.set(user,doc);
          return response(r,200,doc);
        } catch (e) {
          errors.push('SQL: '+e.message);
          return response(r,400,{code:e.code,message:e.message});
        }
      }
      if(u.pathname==='/auth/v1/otp'&&p?.email===email(B))return response(r,200,{});
      if(u.pathname==='/auth/v1/verify'&&p?.email===email(B)&&p?.token==='001234')return response(r,200,fixture(B));
      if(u.pathname==='/auth/v1/logout'&&[A,B].includes(user))return response(r,204);
      if(u.pathname==='/auth/v1/user'&&[A,B].includes(user))return response(r,200,fixture(user).user);
      if(u.pathname==='/auth/v1/token'&&p?.refresh_token) {
        const owner=[A,B].find(id=>fixture(id).refresh_token===p.refresh_token);
        if(owner)return response(r,200,fixture(owner));
      }
      errors.push('Unexpected service request: '+u.pathname);
      return response(r,404,{message:'unexpected test route'});
    });
    await ctx.addInitScript(({key,session,legacy,guestSeed})=>{
      if(location.protocol==='about:')return;
      if(sessionStorage.getItem('qa:init'))return;
      sessionStorage.setItem('qa:init','1');
      if(session)localStorage.setItem(key,JSON.stringify(session));
      if(guestSeed)localStorage.setItem(legacy,JSON.stringify(guestSeed));
    },{key,session:uid?fixture(uid):null,legacy,guestSeed});
    const page=await ctx.newPage();
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console',m=>{ if(['error','warning'].includes(m.type()))transport.push(m.type()+': '+m.text()); });
    page.on('response', r=> transport.push('HTTP '+r.status()+': '+new URL(r.url()).pathname));
    page.on('requestfailed', r=> transport.push('FAIL '+new URL(r.url()).pathname+': '+r.failure()?.errorText));
    opened.push(page);
    return {ctx,page};
  }
  const mobile = await context({width:390,height:844},true,A,{1:true});
  const desktop = await context({width:1440,height:950},false,A);
  const a=mobile.page,d=desktop.page;
  // Allow the 20s poll if a focus event coincides with a request already in flight.
  const learned = page => page.getByRole('button',{name:'Изучено',exact:true});
  const fresh = page => page.getByRole('button',{name:'Изучил',exact:true});
  const onlineRefresh = page => page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  const ticket = async (page, id, subject='physics') => {
    await page.goto(app+'#/'+subject+'/'+id,{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:/^(Изучил|Изучено)$/}).waitFor({state:'visible', timeout:30000});
  };
  const upload = (id,val,uid=A) => waitFor(()=>docs.get(uid)[field(id)]?.v===val,'uploaded ticket '+id+' as '+val);
  const openAccount = async page => {
    await page.getByRole('button',{name:'Настройки: аккаунт, чтение и тема'}).click();
    await page.getByRole('button',{name:/Аккаунт.*Вход по коду из письма/}).click();
  };
  const closeAccount = page => page.getByRole('button',{name:'Закрыть настройки'}).click();

  await ticket(a,2);
  await learned(a).waitFor({timeout:40000});
  await upload(1,'learned');
  assert.equal(docs.get(A)[field(2)].v,'learned');
  await ticket(d,1);
  await learned(d).waitFor({timeout:40000});
  check('mobile existing guest mark imported, existing cloud mark remains, desktop receives both');

  await ticket(a,3);
  await fresh(a).click();
  await upload(3,'learned');
  await ticket(d,3);
  await onlineRefresh(d);
  await learned(d).waitFor({timeout:40000});
  check('mobile change reaches desktop');

  await learned(d).click();
  await upload(3,null);
  await onlineRefresh(a);
  await fresh(a).waitFor({timeout:40000});
  await a.reload({waitUntil:'domcontentloaded'});
  await fresh(a).waitFor({timeout:40000});
  check('desktop unmark reaches mobile and remains cleared after reload');

  await ticket(a,4);
  await ticket(d,5);
  await Promise.all([fresh(a).click(), fresh(d).click()]);
  await Promise.all([upload(4,'learned'), upload(5,'learned')]);
  assert.deepEqual(docs.get(A)['schedule:daily'].v.done.physics,[3,4,5]);
  check('concurrent changes to different tickets and daily counts both survive');

  // WebKit does not reload even intercepted documents in network-offline mode.
  // Exercise that leg in Chromium and verify delivery to the other profile.
  const offline=phoneBrowser===browser ? mobile : desktop;
  const peer=offline===mobile ? d : a;
  await ticket(offline.page,6);
  await offline.ctx.setOffline(true);
  await fresh(offline.page).click();
  await learned(offline.page).waitFor({timeout:40000});
  assert.equal(docs.get(A)[field(6)],undefined);
  await offline.page.reload({waitUntil:'domcontentloaded'});
  await learned(offline.page).waitFor({timeout:40000});
  await offline.ctx.setOffline(false);
  await upload(6,'learned');
  await ticket(peer,6);
  await onlineRefresh(peer);
  await learned(peer).waitFor({timeout:40000});
  check('offline changes survive reload and reach the second browser on reconnect');

  await ticket(a,8,'analytic-geometry');
  await a.getByRole('button',{name:'Повторить',exact:true}).click();
  await waitFor(()=>docs.get(A)['geometry:ticket:8']?.v==='repeat','geometry repeat uploaded');
  await ticket(d,8,'analytic-geometry');
  await onlineRefresh(d);
  await d.getByRole('button',{name:'На повторении',exact:true}).waitFor({timeout:40000});
  await fresh(d).click();
  await waitFor(()=>docs.get(A)['geometry:ticket:8']?.v==='learned','geometry learned uploaded');
  await onlineRefresh(a);
  await learned(a).waitFor({timeout:40000});
  await a.getByRole('button',{name:'Повторить',exact:true}).waitFor({timeout:40000});
  await ticket(d,8,'calculus');
  await fresh(d).click();
  await waitFor(()=>docs.get(A)['calculus:official:8']?.v==='known','calculus mark uploaded');
  await ticket(a,8,'calculus');
  await onlineRefresh(a);
  await learned(a).waitFor({timeout:40000});
  check('geometry repeat/learned transitions and calculus learned mark transfer');

  await a.goto(app);
  await d.goto(app);
  await waitFor(()=>docs.get(A)['calculus:official:8']?.v==='known','calculus rating');
  const button = (page,name) => page.getByRole('button',{name,exact:true});
  await button(a,'Настроить расписание').click();
  await a.locator('#exam-date-physics').fill('2031-06-15');
  await button(a,'Увеличить цель: Физика').click();
  await button(a,'Сохранить план').click();
  await waitFor(()=>docs.get(A)['schedule:plan']?.v.subjects.physics.examDate==='2031-06-15','plan uploaded');
  await onlineRefresh(d);
  await button(d,'Изменить').click();
  assert.equal(await d.locator('#exam-date-physics').inputValue(),'2031-06-15');
  await button(d,'Отмена').click();
  check('schedule from phone visible on desktop');

  await ticket(d,95,'calculus/exam');
  await d.getByRole('button',{name:'Повторить',exact:true}).click();
  await waitFor(()=>docs.get(A)['calculus:official:95']?.v==='repeat','highest calculus ID');
  await d.getByRole('button',{name:'Настройки: аккаунт, чтение и тема'}).click();
  await d.getByRole('slider').first().press('End');
  await waitFor(()=>docs.get(A)['pref:font-size']?.v===22,'font size uploaded');
  await closeAccount(d);
  await ticket(a,95,'calculus/exam');
  await onlineRefresh(a);
  await button(a,'На повторении').waitFor();
  await a.waitForFunction(()=>getComputedStyle(document.querySelector('main .study-prose')).fontSize==='22px');
  check('desktop to phone calculus 95 and reading preference');

  // Emulate the previous rejection of an entire mixed submission. The application
  // should drain its persistent journal on the next launch without manual retry.
  await ticket(d,13);
  simulatedRpcFailure=true;
  await fresh(d).click();
  await waitFor(()=>hits.some(h=>h.changes[field(13)] && h.changes['schedule:daily']), 'mixed upload');
  await learned(d).waitFor();
  assert.equal(docs.get(A)[field(13)],undefined);
  await d.goto('about:blank');
  simulatedRpcFailure=false;
  await ticket(d,13);
  await upload(13,'learned');
  await d.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.includes(':op:')));
  await ticket(a,13);
  await onlineRefresh(a);
  await learned(a).waitFor();
  check('unacknowledged mark and daily log sent automatically after reopening');

  await ticket(d,7);
  simulatedRpcFailure=true;
  const uploaded7=()=>hits.some(h=>h.changes[field(7)]);
  await fresh(d).click();
  await waitFor(uploaded7, 'failed RPC attempted');
  await d.reload({waitUntil:'domcontentloaded'});
  await learned(d).waitFor();
  assert.ok(await d.evaluate(()=>Object.keys(localStorage).some(k=>k.includes(':op:'))));
  assert.equal(docs.get(A)[field(7)],undefined);
  await openAccount(d);
  await d.getByRole('button',{name:'Повторить синхронизацию'}).waitFor({timeout:40000});
  simulatedRpcFailure=false;
  await d.getByRole('button',{name:'Повторить синхронизацию'}).click();
  await upload(7,'learned');
  await d.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.includes(':op:')));
  await ticket(a,7);
  await onlineRefresh(a);
  await learned(a).waitFor();
  await closeAccount(d);
  check('temporary RPC failure keeps edits and exposes retry');

  if (lane==='dev') {
    for (const [subject,mode] of [['physics','cards'],['analytic-geometry','trainer']]) {
      await d.goto(app+'#/'+subject+'/1?mode='+mode);
      await d.getByRole('radio',{name:/Доказательства/}).first().click();
      await button(d,'Начать раунд').click();
      await button(d,'Показать ответ').click();
      await button(d,'Дальше (на повтор)').click();
      const start = 'result:'+subject+':proof:';
      const resultKey = () => Object.keys(docs.get(A)).find(k=>k.startsWith(start));
      await waitFor(()=>docs.get(A)[resultKey()]?.v==='repeat','proof stored for '+subject);
      await onlineRefresh(a);
      await a.waitForFunction(k=>Object.keys(localStorage).some(name=>
        name.endsWith(':cache') && JSON.parse(localStorage[name])[k]?.v==='repeat'
      ),resultKey());
    }
    await ticket(d,7);
    check('shared result keys for both proof trainers reached the other device');
  }

  await openAccount(d);
  await d.getByRole('button',{name:'Выйти из аккаунта'}).click();
  await d.getByLabel('Электронная почта').waitFor({timeout:40000});
  await closeAccount(d);
  await fresh(d).waitFor({timeout:40000});
  await openAccount(d);
  await d.getByLabel('Электронная почта').fill(email(B));
  await d.getByRole('button',{name:'Получить код'}).click();
  await d.getByLabel('Код из письма').fill('001234');
  await d.getByRole('button',{name:'Войти',exact:true}).click();
  await d.getByText(email(B),{exact:true}).waitFor({timeout:40000});
  await closeAccount(d);
  await fresh(d).waitFor({timeout:40000});
  assert.equal(Object.keys(docs.get(B)).length,0);
  assert.equal(docs.get(A)[field(7)].v,'learned');
  assert.equal(await d.evaluate(key=>JSON.parse(localStorage.getItem(key))?.[7],legacy),undefined);
  await fresh(d).click();
  await upload(7,'learned',B);
  assert(hits.every(h=>h.user===h.id), 'identity mismatch');
  check('logout restores guest; a second account does not receive first account progress');

  assert.deepEqual(errors,[]);
  console.log(`All ${checks.length} local PostgreSQL + browser checks passed; no requests reached the real Supabase project.`);
} catch (error) {
  console.error('Browser error diagnostics:',errors,transport.slice(0,40));
  console.error('Most recent sync request fields:', hits.slice(-12).map(({user,id,changes})=>({user:user?.slice(-3),id:id?.slice(-3),fields:Object.keys(changes)})));
  for(const page of opened)console.error(page.url(),await page.locator('main button').evaluateAll(nodes=>nodes.filter(n=>/Изуч|Повтор/.test(n.innerText)).map(n=>[n.innerText.slice(0,40),n.getAttribute('aria-label'),n.getBoundingClientRect().width])).catch(()=>[]),(await page.locator('body').innerText({timeout:4000}).catch(()=>'' )).slice(0,2800));
  throw error;
} finally { if(phoneBrowser!==browser)await phoneBrowser.close(); await browser.close(); await db.close(); }
