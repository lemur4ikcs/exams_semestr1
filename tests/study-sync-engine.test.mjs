import test from 'node:test'
import assert from 'node:assert/strict'
import {createStudySync} from '../src/lib/studySync.ts'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const wait=async fn=>{for(let i=0;i<200;i++){if(fn())return;await delay(5)}assert.fail('Timed out waiting for sync')}
const realStore=()=>{const m=new Map();return {get length(){return m.size},key(i){return [...m.keys()][i]??null},getItem(k){return m.get(k)??null},setItem(k,v){m.set(k,v)},removeItem(k){m.delete(k)}}}
const online=(v)=>Object.defineProperty(globalThis,'navigator',{value:{onLine:v},configurable:true})
const store=v=>Object.defineProperty(globalThis,'localStorage',{value:v,configurable:true})
const backend=()=>{
  const db=new Map()
  return async(u,fields)=>{const a=db.get(u)??{};for(const [k,s] of Object.entries(fields)){if(!a[k]||s.t>a[k].t||(s.t===a[k].t&&s.c>a[k].c))a[k]=s}db.set(u,a);return structuredClone(a)}
}
const fixture=(t,scope,userId,rpc)=>{
  const vals=[],states=[]
  const x=createStudySync({scope,userId,rpc,onValues:v=>vals.push(v),onStatus:s=>states.push(s)})
  t.after(()=>x.stop())
  return {x,vals,states,last:()=>vals.at(-1),status:()=>states.at(-1)}
}
test.beforeEach(()=>{store(realStore());online(true)})

test('two independent browser stores converge, clear propagates and legacy seed cannot resurrect',async t=>{
  const rpc=backend(), a=fixture(t,'deviceA','u',rpc),b=fixture(t,'deviceB','u',rpc)
  a.x.start({'physics:ticket:3':'learned'})
  await wait(()=>a.status()==='synced')
  b.x.start();await wait(()=>b.last()?.['physics:ticket:3']==='learned')
  b.x.edit({'physics:ticket:3':null,'calculus:ticket:8':true})
  await wait(()=>b.status()==='synced')
  a.x.refresh();await wait(()=>a.last()['physics:ticket:3']===null && a.last()['calculus:ticket:8']===true)
  const c=fixture(t,'deviceC','u',rpc); c.x.start({'physics:ticket:3':'learned'})
  await wait(()=>c.status()==='synced');assert.equal(c.last()['physics:ticket:3'],null)
})
test('concurrent unrelated edits and same-field in-flight edit survive; old pending ops cleared',async t=>{
  const base=backend()
  let release,stall=true
  const rpc=async(u,p)=>{if(stall){stall=false;await new Promise(r=>release=r)}return base(u,p)}
  const a=fixture(t,'a','u',rpc),b=fixture(t,'b','u',base)
  a.x.start({'physics:ticket:4':'repeat'});await wait(()=>typeof release==='function')
  a.x.edit({'physics:ticket:4':'learned'})
  b.x.start();b.x.edit({'geometry:ticket:3':'repeat'});await wait(()=>b.status()==='synced')
  release(); await wait(()=>a.status()==='synced')
  b.x.refresh();await wait(()=>b.last()['physics:ticket:4']==='learned')
  assert.equal(a.last()['geometry:ticket:3'],'repeat')
})
test('offline pending progress survives reload without being shown to another account',async t=>{
  const rpc=backend(),a=fixture(t,'laptop','A',rpc)
  online(false);a.x.start();a.x.edit({'calculus:proof:proof-3-1':true})
  assert.equal(a.last()['calculus:proof:proof-3-1'],true);assert.equal(a.status(),'offline');a.x.stop()
  const b=fixture(t,'laptop','B',rpc);b.x.start();assert.deepEqual({...b.last()},{});b.x.stop()
  const a2=fixture(t,'laptop','A',rpc);a2.x.start();assert.equal(a2.last()['calculus:proof:proof-3-1'],true)
  online(true);a2.x.refresh();await wait(()=>a2.status()==='synced')
  const a3=fixture(t,'phone','A',rpc);a3.x.start();await wait(()=>a3.last()['calculus:proof:proof-3-1']===true)
})
test('ignores requests resolving after logout; retry does not mark unacknowledged writes as synced',async t=>{
  let release; const rpc=async()=>await new Promise(r=>{release=r})
  const a=fixture(t,'guest','A',rpc)
  a.x.start();await wait(()=>typeof release==='function');a.x.stop()
  const count=a.vals.length
  release({'calculus:ticket:1':{v:true,t:1,c:'a'}});await delay(10)
  assert.equal(a.vals.length,count)
  let fail=true;const back=backend()
  const b=fixture(t,'mobile','B',async(u,d)=>fail?{}:back(u,d));b.x.start({'calculus:ticket:1':true})
  await wait(()=>b.status()==='error')
  fail=false;b.x.refresh();await wait(()=>b.status()==='synced')
  assert.equal((await back('B',{}))['calculus:ticket:1'].v,true)
})
test('bounded batches retain every pending field through acknowledgements',async t=>{
  const base=backend(),chunks=[]
  const a=fixture(t,'kiosk','K',async(u,p)=>{chunks.push(Object.keys(p).length);return base(u,p)})
  const rows=Object.fromEntries(Array.from({length:220},(_,i)=>['test:item:'+i,true]))
  a.x.start(rows);await wait(()=>a.status()==='synced')
  assert.deepEqual(chunks,[100,100,20]);assert.equal(Object.keys(await base('K',{})).length,220)
})
test('unavailable localStorage still allows server sync in current session',async t=>{
  store(new Proxy({}, {get(){throw Error('disabled')}}))
  const back=backend(),a=fixture(t,'private-browsing','u',back)
  a.x.start();a.x.edit({'physics:formula:1':true})
  await wait(()=>a.status()==='synced');assert.equal((await back('u',{}))['physics:formula:1'].v,true)
})

test('hung requests time out, retain journal and recover; stop aborts active RPC',async t=>{
  let lastStatus,signal,dangling=true
  const base=backend()
  const a=createStudySync({userId:'U',scope:'tiny-timeout',timeoutMs:30,
    rpc:async(u,p,s)=>{signal=s;return dangling?new Promise(()=>{}):base(u,p)},
    onValues:()=>{},onStatus:v=>lastStatus=v})
  t.after(()=>a.stop());a.start({'physics:ticket:2':'repeat'})
  await wait(()=>lastStatus==='error');assert.equal(signal.aborted,true)
  dangling=false;a.refresh();await wait(()=>lastStatus==='synced')
  assert.equal((await base('U',{}))['physics:ticket:2'].v,'repeat')
  const old=signal;dangling=true;a.refresh();await wait(()=>signal!==old);a.stop()
  assert.equal(signal.aborted,true)
})

test('seedOnce imports newly-synced fields once for already-seeded accounts without overwriting cloud or tombstones',async t=>{
  const rpc=backend()
  await rpc('u',{
    'calculus:official:17':{v:null,t:5000,c:'other-device'},
    'pref:theme':{v:'dark',t:4000,c:'other-device'},
  })
  const a=fixture(t,'upgrade','u',rpc)
  a.x.start({'physics:ticket:1':'learned'})
  await wait(()=>a.status()==='synced')
  // Simulate second launch on an already-seeded account with local site-v2 values.
  a.x.seedOnce('site-v2',{
    'calculus:official:17':'known',
    'calculus:official:18':'repeat',
    'active:calculus-official':18,
    'pref:theme':'light',
    'pref:font-size':18.5,
  })
  await wait(()=>a.status()==='synced')
  const stored=await rpc('u',{})
  assert.equal(stored['calculus:official:17'].v,null)
  assert.equal(stored['calculus:official:18'].v,'repeat')
  assert.equal(stored['active:calculus-official'].v,18)
  assert.equal(stored['pref:theme'].v,'dark')
  assert.equal(stored['pref:font-size'].v,18.5)
  // Running seedOnce again with the same tag must be a no-op.
  a.x.seedOnce('site-v2',{'calculus:official:19':'known'})
  await delay(25)
  assert.equal((await rpc('u',{}))['calculus:official:19'],undefined)
})

test('full-site fields converge across two devices and propagate clear',async t=>{
  const rpc=backend(), a=fixture(t,'phone','u',rpc), b=fixture(t,'laptop','u',rpc)
  a.x.start()
  b.x.start()
  await wait(()=>a.status()==='synced'&&b.status()==='synced')
  a.x.edit({
    'calculus:official:17':'known',
    'active:calculus-official':17,
    'pref:theme':'dark',
    'pref:font-size':19,
  })
  await wait(()=>a.status()==='synced')
  b.x.refresh()
  await wait(()=>
    b.last()['calculus:official:17']==='known' &&
    b.last()['active:calculus-official']===17 &&
    b.last()['pref:theme']==='dark' &&
    b.last()['pref:font-size']===19
  )
  b.x.edit({'calculus:official:17':null})
  await wait(()=>b.status()==='synced')
  a.x.refresh()
  await wait(()=>a.last()['calculus:official:17']===null)
})

test('a rejected field stays pending without blocking other edits or pulls', async t=>{
  const base=backend()
  let supported=false
  const rpc=async (uid,values)=>{
    if(!supported && values['result:physics:new:1'])throw {code:'22023',message:'Unknown progress key'}
    return base(uid,values)
  }
  const a=fixture(t,'future','U',rpc)
  a.x.start({'result:physics:new:1':'done','physics:ticket:1':'learned'})
  await wait(()=>a.status()==='error')
  assert.equal((await base('U',{}))['physics:ticket:1'].v,'learned')
  assert.equal(a.last()['result:physics:new:1'],'done')
  assert.equal((await base('U',{}))['result:physics:new:1'],undefined)
  await base('U',{'geometry:ticket:1':{v:'repeat',t:100,c:'laptop'}})
  a.x.edit({'pref:theme':'dark'})
  await wait(()=>a.status()==='error' && a.last()['geometry:ticket:1']==='repeat')
  assert.equal((await base('U',{}))['pref:theme'].v,'dark')
  supported=true
  a.x.refresh()
  await wait(()=>a.status()==='synced')
  assert.equal((await base('U',{}))['result:physics:new:1'].v,'done')
})
