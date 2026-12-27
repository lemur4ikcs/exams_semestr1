/** Per-account, per-field study progress; never stores auth tokens or guest state. */
export type FieldValues = Record<string, unknown>
export type SyncStamp = { v: unknown; t: number; c: string }
export type SyncFields = Record<string, SyncStamp>
export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error'

type Options = {
  userId: string
  scope: string
  rpc: (userId: string, changes: SyncFields, signal?: AbortSignal) => Promise<unknown>
  timeoutMs?: number
  onValues: (values: FieldValues) => void
  onStatus: (status: SyncStatus) => void
}

const dict = <T>(): Record<string,T> => Object.create(null)
const object = (v: unknown): v is Record<string,unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o,k)
const safeKey = (k: string) => /^[a-zA-Z0-9:_-]{1,120}$/.test(k) && !['__proto__','constructor','prototype'].includes(k)
const uid = () => globalThis.crypto?.randomUUID?.() ?? (Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))
const tab = uid()
const memory = new Map<string,string>() // fallback only when storage is denied or full
function get(k:string) {
  if(memory.has(k)) return memory.get(k)!
  try {return localStorage.getItem(k)} catch {return null}
}
function set(k:string,v:string) {
  try { localStorage.setItem(k,v); memory.delete(k) } catch { memory.set(k,v) }
}
function del(k:string) {
  memory.delete(k)
  try {localStorage.removeItem(k)} catch { /* browser denied storage */ }
}
function keys(prefix:string) {
  const keys = new Set<string>()
  try { for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k?.startsWith(prefix)) keys.add(k) } } catch { /* memory-only mode */ }
  for(const k of memory.keys()) if(k.startsWith(prefix)) keys.add(k)
  return keys
}
function parse(k:string):unknown {
  try { return JSON.parse(get(k) ?? 'null') } catch { return null }
}
function asMap(raw:unknown,strict=false):SyncFields {
  if(!object(raw)) { if(strict) throw Error('Invalid sync response'); return dict() }
  const out=dict<SyncStamp>()
  for(const [k,e] of Object.entries(raw)){
    if(!safeKey(k)||!object(e)||!has(e,'v')||typeof e.t!=='number'||!Number.isSafeInteger(e.t)||e.t<0||
       typeof e.c!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(e.c)){
      if(strict) throw Error('Invalid sync field')
      continue
    }
    out[k]={v:e.v,t:e.t,c:e.c}
  }
  return out
}
function cmp(a:SyncStamp,b:SyncStamp){ return a.t-b.t || (a.c<b.c?-1:a.c>b.c?1:0) }
function merge(a:SyncFields,b:SyncFields){
  for(const [k,s] of Object.entries(b)) if(!a[k] || cmp(s,a[k])>=0) a[k]=s
  return a
}
const isOffline=()=>typeof navigator!=='undefined' && navigator.onLine===false
const visible=()=>typeof document==='undefined'||document.visibilityState!=='hidden'

export function createStudySync(o:Options) {
  if(!o.userId || !o.scope) throw Error('Account scope required')
  const base='exam:study-sync:v1:'+encodeURIComponent(o.scope)+':'
  const ns=base+encodeURIComponent(o.userId)+':', cacheKey=ns+'cache', seedKey=ns+'seed', ops=ns+'op:'
  let device=get(base+'device')
  if(!device||!/^[A-Za-z0-9_-]{1,40}$/.test(device)) {device=uid();set(base+'device',device)}
  const client=device+'_'+tab // stable device + per-tab nonce disambiguate concurrent edits in the same ms
  let cache:SyncFields=dict(), pending:SyncFields=dict(), clock=1, active=false, used=false, busy=false, failures=0
  let timer:ReturnType<typeof setTimeout>|undefined, poll:ReturnType<typeof setInterval>|undefined
  let rendered='', status:SyncStatus|undefined
  // Immutable journal entries: one tab can never overwrite another tab's unsent operation.
  const journal=new Map<string,SyncFields>()
  // A new or malformed field must not hold back the rest of the journal.
  // Defer only a specific version, never discard it or report it as synced.
  const deferred=new Map<string,SyncStamp>()
  let batchSize=100
  function ready(k:string,e:SyncStamp){
    const held=deferred.get(k)
    return (!held || cmp(held,e)!==0) && (!cache[k] || cmp(e,cache[k])>0)
  }
  let request:AbortController|undefined
  function readJournal(){
    const disk=keys(ops)
    for(const k of journal.keys()) if(!disk.has(k)) journal.delete(k)
    for(const k of disk) if(!journal.has(k)) journal.set(k,asMap(parse(k)))
    pending=dict()
    for(const m of journal.values()) merge(pending,m)
    for(const e of Object.values(pending)) clock=Math.max(clock,e.t)
  }
  function loadCache(){
    merge(cache,asMap(parse(cacheKey)))
    for(const e of Object.values(cache)) clock=Math.max(clock,e.t)
  }
  function persistCache(){
    // Avoid overwriting a newer observation from a different tab.
    loadCache()
    const serialized=JSON.stringify(cache)
    if(get(cacheKey)!==serialized) set(cacheKey,serialized)
  }
  function publish(){
    if(!active)return
    const map=merge(merge(dict(),pending),cache), v=dict<unknown>()
    for(const k of Object.keys(map).sort()) v[k]=map[k].v
    const sig=JSON.stringify(v)
    if(sig!==rendered){rendered=sig;o.onValues(v)}
  }
  function changeStatus(value:SyncStatus){
    if(active && status!==value){status=value;o.onStatus(value)}
  }
  function append(values:FieldValues,seed=false){
    const patch=dict<SyncStamp>(), now=seed?1:Math.max(Date.now(),clock+1)
    for(const [k,v] of Object.entries(values)){
      if(!safeKey(k)||v===undefined||(seed&&(v==null||has(cache,k)||has(pending,k))))continue
      patch[k]={v,t:now,c:client}
    }
    if(!Object.keys(patch).length) return false
    const key=ops+uid()
    set(key,JSON.stringify(patch));journal.set(key,patch);merge(pending,patch);clock=Math.max(clock,now)
    return true
  }
  function schedule(ms:number,retryDeferred=false){
    if(!active)return
    clearTimeout(timer); timer=setTimeout(()=>{
      timer=undefined
      if(retryDeferred)deferred.clear()
      void flush()
    },ms)
  }
  async function flush(){
    if(!active||busy)return
    readJournal()
    if(isOffline()){changeStatus('offline');return}
    const batch=Object.fromEntries(Object.entries(pending).filter(([k,e])=>ready(k,e)).slice(0,batchSize))
    const uploading=Object.keys(batch).length>0
    if(uploading||status!=='synced')changeStatus('syncing')
    busy=true
    const controller=new AbortController();request=controller
    const deadline=setTimeout(()=>controller.abort(),o.timeoutMs??15000)
    let rejectAbort=()=>{}
    const aborted=new Promise<never>((_,reject)=>{rejectAbort=()=>reject(Error('Sync request aborted'));controller.signal.addEventListener('abort',rejectAbort,{once:true})})
    try{
      const data=await Promise.race([o.rpc(o.userId,batch,controller.signal),aborted])
      if(!active)return // ignore a completed request after logout or account switch
      const remote=asMap(data,true)
      for(const [k,e] of Object.entries(batch))
        if(!remote[k]||cmp(remote[k],e)<0) throw Error('Unacknowledged progress')
      merge(cache,remote);persistCache();readJournal()
      for(const [key,m] of journal){
        if(Object.entries(m).every(([k,e])=>cache[k]&&cmp(cache[k],e)>=0)) {
          del(key);journal.delete(key)
        }
      }
      readJournal();publish();failures=0;batchSize=100
      if(!journal.size) {
        deferred.clear()
        changeStatus('synced')
      } else if(Object.entries(pending).some(([k,e])=>ready(k,e))) {
        changeStatus('syncing');schedule(50)
      } else {
        changeStatus('error');failures=1;schedule(60000,true)
      }
    } catch (error) {
      if(!active)return
      // Only a field validation error permits splitting. Timeouts, auth
      // errors and storage limits retain the original batch and backoff.
      if(uploading && !isOffline() && object(error) && error.code==='22023' &&
        typeof error.message==='string' && /^(Unknown progress key|Invalid progress (value|clock)|Invalid cell|Progress key too long|Progress clock out of range)$/.test(error.message)){
        const fields=Object.entries(batch)
        if(fields.length>1) batchSize=Math.ceil(fields.length/2)
        else {
          deferred.set(fields[0][0],fields[0][1])
          batchSize=100
        }
        schedule(175)
        return
      }
      changeStatus(isOffline()?'offline':'error')
      if(!isOffline()) schedule(Math.min(60000,1000*2**Math.min(6,failures++)))
    } finally {clearTimeout(deadline);controller.signal.removeEventListener('abort',rejectAbort);request=undefined;busy=false}
  }
  function refresh(){ if(active){changeStatus(isOffline()?'offline':'syncing');schedule(0,true)} }
  function localChange(e:StorageEvent){
    if(!active || (e.key!==null && !e.key.startsWith(ns)))return
    loadCache();readJournal();publish()
    if(e.key?.startsWith(ops)&&e.newValue!==null){changeStatus(isOffline()?'offline':'syncing');schedule(200)}
  }
  function attention(){if(visible())refresh()}
  function lost(){changeStatus('offline')}
  return {
    start(seed:FieldValues={}){
      if(used)return
      used=true;active=true;loadCache();readJournal()
      if(!get(seedKey) && Object.keys(seed).length){
        append(seed,true);set(seedKey,'1')
      }
      publish();changeStatus(isOffline()?'offline':'syncing')
      if(typeof window!=='undefined'){
        window.addEventListener('focus',refresh);window.addEventListener('online',refresh);window.addEventListener('offline',lost)
        window.addEventListener('storage',localChange)
      }
      if(typeof document!=='undefined') document.addEventListener('visibilitychange',attention)
      poll=setInterval(()=>{if(visible()&&!failures)schedule(0)},20000)
      refresh()
    },
    seedOnce(tag:string,values:FieldValues){
      if(!active||!tag)return
      const tagKey=`${ns}seed:${encodeURIComponent(tag)}`
      if(get(tagKey))return
      if(Object.keys(values).length){
        readJournal()
        const added=append(values,true)
        set(tagKey,'1')
        if(added){publish();changeStatus(isOffline()?'offline':'syncing');schedule(0)}
      } else {
        set(tagKey,'1')
      }
    },
    edit(changes:FieldValues){
      if(!active)return
      readJournal()
      if(!append(changes))return
      publish();changeStatus(isOffline()?'offline':'syncing');schedule(175)
    },
    refresh,
    stop(){
      active=false;request?.abort();clearTimeout(timer);clearInterval(poll)
      if(typeof window!=='undefined'){
        window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('offline',lost)
        window.removeEventListener('storage',localChange)
      }
      if(typeof document!=='undefined')document.removeEventListener('visibilitychange',attention)
    }
  }
}

