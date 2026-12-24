'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
 try{
  const c=await browser.newContext({viewport:{width:1440,height:950},reducedMotion:'reduce'});
  const faults=[],external=[];
  await c.route(/^https?:\/\//,r=>{external.push(r.request().url());return r.abort()});
  const p=await c.newPage(); p.on('pageerror',e=>faults.push(e.message));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'#physics');
  const f=p.frameLocator('iframe:visible');
  await f.locator('#ticket-body-slot .katex').first().waitFor();
  const result=await f.locator('body').evaluate(() => {
    const row=(id)=>document.querySelector('[data-ticket-id="'+id+'"]');
    const info=[];
    for(let id=1; id<=58; id++){
      row(id).click();
      const pane=document.getElementById('ticket-body-slot');
      const active=document.querySelector('[data-ticket-id].active');
      info.push({
        id, selected:Number(active?.dataset.ticketId),
        textLength:pane.textContent.trim().length,
        formulas:pane.querySelectorAll('.katex').length,
        formulaErrors:pane.querySelectorAll('.katex-error').length
      });
    }
    return info;
  });
  assert.equal(result.length,58);
  for(const item of result){
    assert.equal(item.selected,item.id);
    assert.ok(item.textLength>60,'ticket '+item.id+' body is empty');
  }
  assert.equal(result.filter(x=>x.formulas>0).length,58,'KaTeX output on every ticket');
  const withErrors=result.filter(x=>x.formulaErrors>0);
  assert.deepEqual(faults,[]); assert.deepEqual(external,[]);
  console.log('PASS physics, file://, Chromium '+browser.version()+': opened all 58 tickets in order; nonempty theory and rendered formula output in every one.');
  console.log('Formula render blocks: '+result.reduce((a,x)=>a+x.formulas,0)+'; tickets with KaTeX marker errors: '+(withErrors.map(t=>t.id).join(', ')||'none')+'.');
 } finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
