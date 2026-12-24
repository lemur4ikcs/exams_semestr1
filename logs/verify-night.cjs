'use strict';
const {chromium}=require('playwright');const {pathToFileURL}=require('node:url');const path=require('node:path');
const assert=require('node:assert/strict');
const cases=[['physics','#theme-toggle','.ticket-card'],['analytic-geometry','#themeBtn','#mainContent:has(>.q-header)'],['calculus','#themeToggleBtn','#theoryArticle']];
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu','--disable-webgl']});try{
for(const width of [320,390,1440]){
const c=await b.newContext({viewport:{width,height:900},reducedMotion:'reduce'});const p=await c.newPage();p.setDefaultTimeout(18000);
const coord=[];for(const [id,button,panel] of cases){
 await p.goto(pathToFileURL(path.resolve(__dirname,'../subjects',id+'.html')).href);
 if(id==='calculus'&&width<800)await p.locator('#ticketList button').first().click();
 await p.locator(panel).waitFor();await p.locator('.katex').first().waitFor({state:'attached'});
 const dims=await p.locator(panel).boundingBox();coord.push([dims.x,dims.y,dims.width].map(Math.round));
 const before=await p.evaluate(()=>[document.documentElement.dataset.theme,getComputedStyle(document.body).backgroundColor]);
 await p.locator(button).click({noWaitAfter:true});
 await p.waitForFunction(old=>getComputedStyle(document.body).backgroundColor!==old,before[1]);
 const after=await p.evaluate(()=>[document.documentElement.dataset.theme,getComputedStyle(document.body).backgroundColor]);
 assert.notEqual(before[0],after[0]);assert.notEqual(before[1],after[1]);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),id+' page overflow');
}
assert.ok(coord.every(a=>a.every((n,i)=>Math.abs(n-coord[0][i])<=2)),JSON.stringify(coord));
console.log('PASS '+width+'px all three source theme controls, matched folio x/y/width '+coord.map(a=>a.join('/')).join(', ')+'; formulas rendered, no page overflow.');
await c.close();}
const c=await b.newContext();const p=await c.newPage();await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?glass=off#physics');assert.ok(await p.locator('#picker').isVisible());assert.equal(await p.locator('[data-atlas-tabs-mounted]').count(),0);await p.locator('#picker').selectOption('calculus');await p.waitForURL(/#calculus$/);console.log('PASS ?glass=off native selector remains usable.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
