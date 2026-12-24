#!/usr/bin/env node
'use strict';
// Run with Node.js and Playwright installed; runs only against this static copy.
// Browser contexts are fresh and all non-local requests are blocked.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const courseLabels={'physics':'Физика','analytic-geometry':'Ангем','calculus':'Матан'};
async function selectCourse(page,id){
  const official=page.locator('#atlas-glass-switch').getByRole('tab',{name:courseLabels[id],exact:true});
  if(await official.isVisible())await official.click();
  else await page.locator('#picker').selectOption(id);
}
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const subjects = ['physics','analytic-geometry','calculus'];
const mime = { '.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png' };
const server = http.createServer(async (req,res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if (pathname === '/') pathname = '/index.html';
    const target = path.resolve(root, '.' + pathname);
    if (!target.startsWith(root + path.sep)) return res.writeHead(403).end();
    const bytes = await fs.readFile(target);
    res.writeHead(200, {'Content-Type':mime[path.extname(target)] || 'application/octet-stream'}).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
const keyFor = {physics:'physics_exam_1sem_all58_learned_v1','analytic-geometry':'ag_b26_complete_74_v3',calculus:'matan_mifi_v1'};

async function frameFor(page,id) {
  const selector = 'iframe[src="subjects/' + id + '.html"]:visible';
  const owner = page.locator(selector);
  await owner.waitFor({state:'visible'});
  assert.equal(await page.locator('#stage iframe:visible').count(),1,'one subject frame visible');
  const handle = await owner.elementHandle();
  const frame = await handle.contentFrame();
  await frame.waitForURL(url => url.pathname.endsWith('/' + id + '.html'));
  return frame;
}
function status(frame,id) {
  if (id === 'physics') return frame.locator('#btn-mark-done').getAttribute('aria-pressed');
  if (id === 'analytic-geometry') return frame.locator('#markLearnedBtn').textContent();
  return frame.locator('#toggleStudiedBtn').textContent();
}
async function storage(frame,id) {
  return frame.evaluate(key => localStorage.getItem(key),keyFor[id]);
}
async function visible(frame,selector) { await frame.locator(selector).first().waitFor({state:'visible'}); }
async function absent(frame,selector) { await frame.locator(selector).first().waitFor({state:'hidden'}); }
async function click(frame,selector) { await frame.locator(selector).first().click(); }
function assertStudied(id,value) {
  if (id === 'physics') assert.equal(value,'true');
  else if (id === 'analytic-geometry') assert.match(value,/Выучен/);
  else assert.match(value,/Изучено/);
}
async function layout(page,frame,id) {
  const box = await page.locator('#stage iframe:visible').boundingBox();
  assert.ok(box.width >= 300 && box.height >= 400,'subject reading area usable');
  const viewport = page.viewportSize();
  assert.ok(box.x >= -1 && box.x + box.width <= viewport.width + 2,id+' frame fits visible viewport');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2),'viewer root horizontal overflow');
  const dim = await frame.evaluate(() => ({
    width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,
    tex:!!window.katex,
  }));
  assert.ok(dim.scroll - dim.width <= 2,id + ' root horizontal overflow: ' + JSON.stringify(dim));
  assert.ok(dim.tex,id + ' bundled KaTeX loaded');
}
async function openCalculusTicket(frame) {
  const mobileList = frame.locator('#theoryLayout[data-mobile-view="list"] #ticketList button[data-ticket-id="1"]');
  if(await mobileList.isVisible() && !(await frame.locator('#toggleStudiedBtn').isVisible())) await mobileList.click();
}
async function doStudy(frame,id) {
  if(id === 'physics') {
    await visible(frame,'#btn-mark-done');
    await visible(frame,'#ticket-body-slot .katex');
    assert.match(await frame.locator('.brand-title').textContent(),/1–58/);
    const numbers = await frame.locator('#sidebar-list [data-ticket-id]').evaluateAll(items=>items.map(item=>Number(item.dataset.ticketId)));
    assert.deepEqual(numbers,Array.from({length:58},(_,i)=>i+1),'physics lists each of the 58 tickets');
    assert.equal((await frame.locator('.ticket-header-row .badge-num').textContent()).trim(),'Билет 1 / 58');
    assert.equal(await frame.locator('#ticket-body-slot .katex-error').count(),0,'ticket 1 formula parse errors');
    await click(frame,'button[data-mode="cards"]:visible');
    await visible(frame,'#btn-reveal-card');
    await absent(frame,'.flashcard-back');
    await click(frame,'#btn-reveal-card');
    await visible(frame,'.flashcard-back');
    await visible(frame,'#card-back-slot .katex');
    assert.equal(await frame.locator('#card-back-slot .katex-error').count(),0,'card formula parse errors');
    await visible(frame,'#btn-card-done');
    await click(frame,'#btn-card-done');
    await absent(frame,'.flashcard-back');
    await click(frame,'button[data-mode="notes"]:visible');
    await visible(frame,'#btn-mark-done');
    assertStudied(id,await status(frame,id));
    if (await frame.locator('#btn-open-drawer').isVisible()) await click(frame,'#btn-open-drawer');
    await frame.locator('#search-input').fill('58');
    await click(frame,'#sidebar-list [data-ticket-id="58"]');
    assert.equal((await frame.locator('.ticket-header-row .badge-num').textContent()).trim(),'Билет 58 / 58');
    assert.ok(await frame.locator('#btn-next').isDisabled(),'ticket 58 ends course');
    await visible(frame,'#ticket-body-slot .katex');
    assert.equal(await frame.locator('#ticket-body-slot .katex-error').count(),0,'ticket 58 formula parse errors');
    await frame.locator('#chk-exam').check();
    const proof = frame.locator('#ticket-body-slot .proof-block').first();
    assert.equal(await proof.evaluate(el=>el.classList.contains('revealed')),false,'exam starts with hidden proof');
    await proof.locator('.proof-reveal-btn').click();
    assert.equal(await proof.evaluate(el=>el.classList.contains('revealed')),true,'exam proof opens on request');
    await click(frame,'#btn-mark-done');
    assertStudied(id,await status(frame,id));
    const saved = JSON.parse(await storage(frame,id));
    assert.deepEqual(saved,{'1':true,'58':true},'learned state written for both physics endpoints');
  } else if(id === 'analytic-geometry') {
    await visible(frame,'#markLearnedBtn');
    await visible(frame,'#mainContent .katex');
    await click(frame,'#markLearnedBtn');
    assertStudied(id,await status(frame,id));
    await click(frame,'button[data-view="trainer"]:visible');
    await visible(frame,'#flashcardBox');
    const before = await frame.locator('.flashcard-body').textContent();
    assert.match(await frame.locator('.flashcard-meta').textContent(),/· Вопрос/);
    await click(frame,'#fcFlipBtn');
    assert.match(await frame.locator('.flashcard-meta').textContent(),/· Ответ/);
    assert.notEqual(await frame.locator('.flashcard-body').textContent(),before);
    await click(frame,'button[data-view="theory"]:visible');
    assertStudied(id,await status(frame,id));
  } else {
    await openCalculusTicket(frame);
    await visible(frame,'#toggleStudiedBtn');
    await visible(frame,'#theoryArticle .katex');
    await click(frame,'#toggleStudiedBtn');
    assertStudied(id,await status(frame,id));
    await click(frame,'button[data-tab="trainers"]:visible');
    await visible(frame,'#revealCardBtn');
    await absent(frame,'.trainer-answer-box');
    await click(frame,'#revealCardBtn');
    await visible(frame,'.trainer-answer-box');
    await click(frame,'#hideCardBtn');
    await absent(frame,'.trainer-answer-box');
    await click(frame,'button[data-tab="theory"]:visible');
    await openCalculusTicket(frame);
    assertStudied(id,await status(frame,id));
  }
}
async function run(browser,base,width,kind) {
  const tag = kind + ' ' + width + 'px';
  const ctx = await browser.newContext({
    viewport:{width,height:width < 700 ? 844 : 960}, reducedMotion:'reduce',
    serviceWorkers:'block', hasTouch:width < 700, isMobile:width < 700,
  });
  const denied = new Set(), faults = new Set();
  await ctx.route('**/*',route => {
    const raw = route.request().url();
    const url = new URL(raw);
    if (url.protocol==='file:' || url.protocol==='data:' || raw.startsWith('about:') ||
        (kind==='http'&&url.origin===new URL(base).origin)) return route.continue();
    denied.add(url.hostname || url.protocol);
    return route.abort('blockedbyclient');
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6500);
  page.setDefaultNavigationTimeout(15000);
  page.on('pageerror',error => faults.add(error.message));
  page.on('console',message => {
    if(message.type()==='error' && !message.text().includes('404')) faults.add('console: '+message.text());
  });
  page.on('response',resp => {
    if (resp.status()>=400 && !resp.url().endsWith('/favicon.ico')) faults.add('HTTP '+resp.status()+' '+new URL(resp.url()).pathname);
  });
  page.on('requestfailed',req => {
    const msg=req.failure()?.errorText || '';
    if (!msg.includes('ERR_ABORTED')) faults.add(msg+' '+new URL(req.url()).pathname);
  });
  try {
    console.log('RUN',tag,'open chooser and navigate keyboard');
    await page.goto(base);
    assert.equal(await page.locator('a.card:visible').count(),3,'three subject cards');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth+2),'hub root horizontal overflow');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'),'#course-heading','first keyboard stop is the catalog shortcut');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('data-id'),'physics','first card keyboard focus');
    await page.keyboard.press('Enter');
    let later;
    const saved = new Map();
    for (const id of subjects) {
      if (id!=='physics') await selectCourse(page,id);
      console.log('RUN',tag,id,'open native content');
      const frame=await frameFor(page,id);
      assert.equal(await page.locator('#picker').inputValue(),id);
      await layout(page,frame,id);
      await doStudy(frame,id);
      const stored = await storage(frame,id);
      assert.ok(stored,id+' writes progress');
      saved.set(id,stored);
      later=frame;
      console.log('PASS',tag,id,id==='physics' ? '58 listed; #1 and #58 opened, revealed, learned; bundled math and viewport' : 'theory, reveal, progress, bundled math and viewport');
    }
    await selectCourse(page,'physics');
    assertStudied('physics',await status(await frameFor(page,'physics'),'physics'));
    await page.goBack();
    assert.equal(await page.locator('#picker').inputValue(),'calculus');
    assert.equal(await frameFor(page,'calculus'),later,'return retains live subject frame');
    await page.goForward();
    assert.equal(await page.locator('#picker').inputValue(),'physics');
    await page.locator('#goHome').click();
    await visible(page,'a.card[data-id="physics"]');
    assert.equal(await page.locator(':focus').getAttribute('data-id'),'physics','focus returns to last subject');
    await page.reload();
    await visible(page,'a.card[data-id="physics"]');
    assert.equal(await page.locator('#stage iframe').count(),0,'chooser lazily loads subjects');
    for (const id of subjects) {
      await page.goto(base+'#'+id);
      const frame=await frameFor(page,id);
      assert.equal(await storage(frame,id),saved.get(id),id+' reload progress persists');
      if(id==='calculus') await openCalculusTicket(frame);
      if(id==='physics') assert.equal((await frame.locator('.ticket-header-row .badge-num').textContent()).trim(),'Билет 58 / 58','last physics ticket restored on reload');
      assertStudied(id,await status(frame,id));
    }
    const [external] = await Promise.all([page.waitForEvent('popup'),page.locator('#direct').click()]);
    await external.waitForURL(url => url.pathname.endsWith('/calculus.html'));
    await external.locator('#ticketList').waitFor({state:'attached'});
    await external.close();
    assert.equal(denied.size,0,'unexpected external requests blocked: ' + [...denied]);
    assert.equal(faults.size,0,'JS or load errors: '+[...faults]);
    console.log('PASS',tag,'keyboard, back/forward, home, deep links, separate-tab link, progress after reload, zero external requests or runtime errors');
  } finally { await ctx.close(); }
}

(async () => {
  let browser;
  try {
    await new Promise((ok,err)=>{ server.once('error',err); server.listen(0,'127.0.0.1',ok); });
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu','--disable-webgl']});
    console.log('Chromium '+browser.version()+'; physical iPhone/Safari not tested.');
    const targets = {
      file:pathToFileURL(path.join(root,'index.html')).href,
      http:'http://127.0.0.1:'+server.address().port+'/index.html',
    };
    let failed = false;
    for (const [kind,url] of Object.entries(targets)) {
      for (const width of [390,1440]) {
        try { await run(browser,url,width,kind); }
        catch(e) { failed=true; console.error('FAIL',kind,width+'px',e.message); }
      }
    }
    if(failed) process.exitCode=1;
  } finally { if(browser) await browser.close(); await new Promise(ok=>server.close(ok)); }
})().catch(err=>{console.error(err.message); process.exitCode=1;});
