#!/usr/bin/env node
'use strict';
// Bug Hunter e2e-testing + Motion Pro review-animations and animation-performance.
// Local isolated pages only. Software-GPU measurements are descriptive, not device/FPS claims.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.resolve(root,'index.html')).href;
const names={physics:'Физика','analytic-geometry':'Ангем',calculus:'Матан'};
const target=(page,id)=>page.locator('#atlas-glass-switch').getByRole('radio',{name:names[id],exact:true});
const ids=Object.keys(names);
const configured={
'dgpu':{webgl:true,width:1440,reduce:false},
'mgpu':{webgl:true,width:390,reduce:false},
'reduced':{webgl:true,width:390,reduce:true},
'fallback':{webgl:false,width:320,reduce:false},
'bundle-missing':{webgl:false,width:390,reduce:false,blockBundle:true},
};
async function ready(page,id){
 await page.waitForFunction(id=>location.hash==='#'+id&&document.getElementById('picker').value===id,id);
 assert.equal(await page.locator('#picker').inputValue(),id,'picker and hash disagree');
 const f=page.locator('iframe[src="subjects/'+id+'.html"]:visible');
 await f.waitFor({state:'visible'});
 assert.equal(await page.locator('#stage iframe:visible').count(),1,'one subject rendered');
 const glass=target(page,id);
 if(await glass.isVisible()){
   await target(page,id).and(page.locator('[aria-checked="true"]')).waitFor({state:'visible'});
   assert.equal(await glass.getAttribute('aria-checked'),'true','actual GlassTabs selection disagrees');
 }
 const frame=page.frameLocator('iframe[src="subjects/'+id+'.html"]');
 await frame.locator('.atlas-mode-nav button:visible').first().waitFor();
}
async function userInput(page,locator,mobile){
  await locator.waitFor({state:'visible'});
  const rect=await locator.boundingBox();
  assert.ok(rect&&rect.width>0&&rect.height>0,'click target not visible');
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  if(mobile) await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
}
async function probe(page,windowMs,action){
 const sample=page.evaluate(ms=>new Promise(resolve=>{
  const times=[];
  const long=[];
  let observer;
  try {
   observer=new PerformanceObserver(list=>{for(const t of list.getEntries())long.push(t.duration)});
   observer.observe({entryTypes:['longtask']});
  }catch{}
  const began=performance.now();
  function frame(t) {
   times.push(t);
   if(t-began<ms){requestAnimationFrame(frame);return}
   if(observer) {
    for(const entry of observer.takeRecords())long.push(entry.duration);
    observer.disconnect();
   }
   const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
   resolve({samples:gaps.length,p95:gaps.length?gaps[Math.ceil(gaps.length*.95)-1]:null,max:gaps.at(-1)??null,
      over50:gaps.filter(t=>t>50).length,longTasks:long.length});
  }
  requestAnimationFrame(frame);
 }),windowMs);
 await action();
 return sample;
}
async function caseRun(name,c){
  const executablePath=c.webgl?(process.env.ATLAS_WEBGL_CHROMIUM||process.env.CHROMIUM_PATH):process.env.CHROMIUM_PATH;
  const args=c.webgl?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:['--disable-gpu','--disable-webgl'];
  const b=await chromium.launch({executablePath:executablePath||undefined,args});
  try {
   const ctx=await b.newContext({viewport:{width:c.width,height:900},isMobile:c.width<600,hasTouch:c.width<600,
     reducedMotion:c.reduce?'reduce':'no-preference',serviceWorkers:'block'});
   const blocked=[],faults=[];
   await ctx.route(/^https?:\/\//,r=>{blocked.push(new URL(r.request().url()).hostname);return r.abort('blockedbyclient');});
   if(c.blockBundle) await ctx.route('**/assets/glass/atlas-tabs.js',route=>route.abort('blockedbyclient'));
   const page=await ctx.newPage();
   page.setDefaultTimeout(18000);
   page.setDefaultNavigationTimeout(16000);
   page.on('pageerror',e=>faults.push(e.message));
   await page.addInitScript(()=>{
     const gl=globalThis.WebGL2RenderingContext?.prototype;
     window.__atlasWebGLDraws=0;
     window.__atlasMotionMarkers=0;
     new MutationObserver(items=>{
       for(const item of items) if(item.target.closest?.('#atlas-glass-switch')) window.__atlasMotionMarkers++;
     }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-glass-moving','data-glass-traveling']});
     if(!gl)return;
     for(const name of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']){
       const original=gl[name];
       if(typeof original!=='function')continue;
       gl[name]=function(...args){window.__atlasWebGLDraws++;return Reflect.apply(original,this,args)};
     }
   });
   console.log('RUN',name,c.width+'px','Chromium '+b.version());
   await page.goto(url);
   const chooser=page.locator('a[data-id="physics"]');
   if(c.webgl&&!c.reduce){
      const cover=page.locator('#atlas-glass-catalog');
      const entry=cover.getByRole('radio',{name:names.physics,exact:true});
      await entry.waitFor({state:'visible'});
      assert.equal(await cover.getByRole('radio').count(),3,'three authentic controls on opening catalogue');
      assert.notEqual(await cover.getAttribute('data-atlas-tabs-mounted'),null,'catalogue GlassTabs mount missing');
      await cover.locator('canvas').first().waitFor({state:'attached'});
      for(const button of await cover.getByRole('radio').all()){
        const rect=await button.boundingBox();
        assert.ok(rect&&rect.height>=43.9&&rect.width>=43.9,'catalogue button fails 44px touch target: '+JSON.stringify(rect));
      }
      await userInput(page,entry,c.width<600);
   }else{
      await chooser.focus();
      await page.keyboard.press('Enter');
   }
   await ready(page,'physics');
   if(c.webgl&&!c.reduce){
      const widget=page.locator('#atlas-glass-switch');
      for(const id of ids)await target(page,id).waitFor({state:'visible'});
      assert.equal(await widget.getByRole('radio').count(),3,'three authentic controls');
      const mounted=await widget.getAttribute('data-atlas-tabs-mounted');
      assert.notEqual(mounted,null,'widget mount marker missing');
      const geometry=await widget.getByRole('radio').evaluateAll(tabs=>tabs.map(tab=>{
        const r=tab.getBoundingClientRect();
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return {x:r.x,w:r.width,h:r.height,textFits:tab.scrollWidth<=tab.clientWidth+2,clickable:Boolean(hit&&tab.contains(hit))};
      }));
      for(const t of geometry)assert.ok(t.x>=0&&t.x+t.w<=c.width+2&&t.w>=43.9&&t.h>=43.9&&t.textFits&&t.clickable,'tab size, clipping or pointer interception '+JSON.stringify(t));
      const webgl=await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'));
      assert.ok(webgl,'WebGL2 required for authentic renderer scenario');
      await widget.locator('canvas').first().waitFor({state:'attached'});
      assert.equal(await page.locator('#picker').isVisible(),false,'duplicate native control visible');
      const act=id=>userInput(page,target(page,id),c.width<600);
      if(process.env.ATLAS_MOTION_DIAGNOSTIC==='1'){
        for(const id of ['analytic-geometry','physics']) { await act(id);await ready(page,id); }
        const idle=await probe(page,900,async()=>{});
        const before=await page.evaluate(()=>({gl:window.__atlasWebGLDraws,motion:window.__atlasMotionMarkers}));
        const motion=await probe(page,900,async()=>{await act('analytic-geometry');await ready(page,'analytic-geometry');});
        const after=await page.evaluate(()=>({gl:window.__atlasWebGLDraws,motion:window.__atlasMotionMarkers}));
        const snapshotExcludes=await page.locator('#stage').getAttribute('data-glass-skip');
        const renderer={drawCalls:after.gl-before.gl,markerMutations:after.motion-before.motion};
        console.log('MEASURE',name,'900ms idle vs one warm switch, main JS rAF gaps in ms',JSON.stringify({idle,motion,renderer,snapshotExcludes:snapshotExcludes!==null}));
        assert.ok(motion.samples>0,'no motion samples collected');
        if(!idle.samples)console.log('NOTE',name,'idle rAF baseline unavailable in this run');
        assert.ok(renderer.drawCalls>0||renderer.markerMutations>0,'vendor motion did not run during click');
        await target(page,'analytic-geometry').focus();
        await page.keyboard.press('ArrowRight');
        assert.equal((await page.locator('#atlas-glass-switch :focus').textContent()).trim(),names.calculus,'right arrow moves tab focus');
        if(!page.url().endsWith('#calculus'))await page.keyboard.press('Enter');
        await ready(page,'calculus');
        assert.deepEqual(blocked,[],'unexpected external requests');
        assert.deepEqual(faults,[],'unhandled page errors');
        console.log('PASS',name,'one mounted official canvas, real catalogue click, subject click, keyboard switch, and vendor motion during click');
        return;
      }
      for(const id of ['analytic-geometry','calculus','physics']) { await act(id);await ready(page,id); }
      const measurement=await probe(page,900,async()=>{
        for(const id of ['analytic-geometry','calculus','physics']){
          await act(id);
          await ready(page,id);
        }
      });
      console.log('MEASURE',name,'900ms rapid switch, main JavaScript rAF gaps in ms',JSON.stringify(measurement));
      assert.ok(measurement.samples>0,'no rAF sample');
      // Accessibility and history sync through actual SDK tabs, not a setValue() shortcut.
      await target(page,'physics').focus();
      await page.keyboard.press('ArrowRight');
      const focus=await page.locator('#atlas-glass-switch :focus').textContent();
      assert.equal(focus.trim(),names['analytic-geometry'],'right arrow moves tab focus');
      if(!page.url().endsWith('#analytic-geometry'))await page.keyboard.press('Enter');
      await ready(page,'analytic-geometry');
      await page.goBack({waitUntil:'commit'});
      await ready(page,'physics');
      await page.goForward({waitUntil:'commit'});
      await ready(page,'analytic-geometry');
      await userInput(page,page.locator('#goHome'),c.width<600);
      await chooser.waitFor();
      await page.goBack({waitUntil:'commit'});
      await ready(page,'analytic-geometry');
      console.log('PASS',name,'3 GlassTabs select, one correct frame; accessible arrow/Enter, native value, Back/Forward, return from catalogue');
   }else{
      const selector=page.locator('#picker');
      const tab=target(page,'physics');
      assert.ok(await selector.isVisible()||await tab.isVisible(),'no usable selector in fallback');
      if(c.reduce){
        assert.ok(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
        if(await tab.isVisible()){
          const anims=await page.evaluate(()=>document.getElementById('atlas-glass-switch').getAnimations({subtree:true}).map(a=>a.effect?.getTiming()?.duration).filter(Number.isFinite));
          assert.ok(anims.every(a=>a<=50),'reduced-motion glass still has long-running CSS motion: '+anims.join(', '));
        }
      }
      if(c.blockBundle)assert.ok(await selector.isVisible(),'missing bundle must keep native select');
      for(const id of ['analytic-geometry','calculus','physics']){
         if(await target(page,id).isVisible()) await target(page,id).click();
         else await selector.selectOption(id);
         await ready(page,id);
      }
      console.log('PASS',name,'three subject switches remain usable; '+(await selector.isVisible()?'native static select':'rendered reduced-motion controls'));
   }
   assert.deepEqual(blocked,[],'unexpected external requests');
   assert.deepEqual(faults,[],'unhandled page errors');
  }finally{await b.close()}
}
(async()=>{
  let failed=false;
  for(const name of (process.env.ATLAS_GL_CASES||'dgpu,mgpu,reduced,fallback,bundle-missing').split(',')){
   try{await caseRun(name,configured[name]);}
   catch(e){failed=true;console.error('FAIL',name,e.message);}
  }
  if(failed)process.exitCode=1;
})().catch(err=>{console.error(err.message);process.exitCode=1;});
