'use strict';
// Pass the prior Atlas directory as argument to compare every rendered theory ticket.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const layouts={
  physics:{qty:58,list:'[data-ticket-id]',zone:'#ticket-body-slot'},
  'analytic-geometry':{qty:74,list:'[data-qid]',zone:'#mainContent'},
  calculus:{qty:76,list:'#ticketList [data-ticket-id]',zone:'#theoryArticle'},
};
(async()=>{
 const baseline=path.resolve(process.argv[2]||'exam-hub-v4'), current=path.resolve(__dirname,'..');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
 try{
 for(const [id,shape] of Object.entries(layouts)){
  const snapshots=[];
  for(const root of [baseline,current]){
   const c=await browser.newContext({viewport:{width:1440,height:950},reducedMotion:'reduce'});
   const external=[],errors=[];
   await c.route(/^https?:\/\//,r=>{external.push(r.request().url());return r.abort()});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(path.resolve(root,'subjects',id+'.html')).href);
   await p.waitForFunction(()=>typeof window.renderMathInElement==='function');
   snapshots.push(await p.locator('body').evaluate((body,{qty,list,zone})=>{
    const IDs=[...document.querySelectorAll(list)].slice(0,qty).map(b=>b.dataset.ticketId||b.dataset.qid);
    const all=[];
    for(const n of IDs){
      const selector=list+'[data-'+(list.includes('data-qid')?'qid':'ticket-id')+'="'+n+'"]';
      document.querySelector(selector).click();
      const pane=document.querySelector(zone);
      all.push({number:n,text:pane.textContent,math:[...pane.querySelectorAll('.katex annotation[encoding="application/x-tex"]')].map(e=>e.textContent),
        errors:[...pane.querySelectorAll('.katex-error')].map(e=>e.textContent)});
    }
    return all;
   },shape));
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   await c.close();
  }
  assert.equal(snapshots[0].length,shape.qty,id+' list count');
  assert.deepEqual(snapshots[0].map(x=>Number(x.number)),Array.from({length:shape.qty},(_,i)=>i+1));
  assert.deepEqual(snapshots[1],snapshots[0],id+' exact theory text and math parity');
  console.log('PASS '+id+': '+shape.qty+' rendered theory pages with identical text; '+snapshots[1].reduce((n,t)=>n+t.math.length,0)+' exact matching KaTeX annotations; no newly broken expressions.');
 }
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
