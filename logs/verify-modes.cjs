'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const courseLabels={'physics':'Физика','analytic-geometry':'Ангем','calculus':'Матан'};
async function selectCourse(page,id){
  const official=page.locator('#atlas-glass-switch').getByRole('tab',{name:courseLabels[id],exact:true});
  if(await official.isVisible())await official.click();
  else await page.locator('#picker').selectOption(id);
}
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu','--disable-webgl']});
 try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});
  const external=[],errors=[];
  await context.route(/^https?:\/\//,route=>{external.push(route.request().url());return route.abort()});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4500);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.locator('[data-id=physics]').click();
  let current=()=>page.frameLocator('iframe:visible');
  await current().locator('#btn-mark-done').waitFor({state:'visible'});
  for(const id of ['analytic-geometry','calculus']){
   await selectCourse(page,id);
   const owner=page.locator('iframe[src="subjects/'+id+'.html"]:visible');
   await owner.waitFor();
   const box=await owner.boundingBox();
   assert.ok(box.width<=width+1,'iframe exceeds viewport');
   const f=page.frameLocator('iframe[src="subjects/'+id+'.html"]');
   const click=selector=>f.locator(selector).first().click();
   if(id==='analytic-geometry'){
    await click('button[data-view=trainer]:visible');
    await click('button[data-tmode=quiz]');
    await click('button[data-opt="0"]');
    await f.locator('#quizNextBtn').waitFor();
    assert.equal(await f.locator('button[data-opt]:disabled').count(),4,'answer freezes choices');
    await click('#quizNextBtn');
    assert.equal(await f.locator('button[data-opt]:enabled').count(),4,'next question accepts choices');
   }else{
    await click('button[data-tab=trainers]:visible');
    await click('button[data-mode=cloze]');
    await click('#clozeRevealAllBtn');
    await f.locator('#clozeMarkDoneBtn').waitFor();
    await click('#clozeHideAllBtn');
    await f.locator('#clozeRevealNextBtn').waitFor();
    await click('button[data-mode=proofs]');
    await click('#proofSolutionBtn');
    assert.match(await f.locator('#proofSolutionBtn').textContent(),/Скрыть эталон/);
    await click('#proofSolutionBtn');
    await click('button[data-mode=exam]');
    const timer=f.locator('#examClockValue');const before=await timer.textContent();
    await click('#examTimerToggleBtn');
    if((await timer.textContent())===before) await new Promise(r=>setTimeout(r,1200));
    assert.notEqual(await timer.textContent(),before,'exam timer ticks');
    await click('#examTimerToggleBtn');
    await click('#examToggleAllBtn');
    assert.match(await f.locator('#examToggleAllBtn').textContent(),/Скрыть все/);
   }
  }
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log('PASS file:// '+width+'px: geometry quiz; calculus gaps, proof reveal, exam timer and answers; iframe fits; no external requests or JS exceptions.');
  await context.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
