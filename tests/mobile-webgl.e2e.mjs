// npm run build && CHROMIUM_PATH=/path/to/chromium node tests/mobile-webgl.e2e.mjs
// Test actual WebGL draws separately from the no-GPU fallback in study-ui.e2e.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 822 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', colorScheme: 'dark',
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', message => {
    if (/failed to compile|WebGL: INVALID|CONTEXT_LOST_WEBGL/.test(message.text())) errors.push(message.text());
  });
  // Software rendering can be very slow. Check the work per gesture, not a specific FPS.
  page.setDefaultTimeout(180000);
  const dist = resolve('dist');
  const origin = 'https://exam.test/dev/';
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (!url.href.startsWith(origin)) return route.abort();
    const path = resolve(dist, url.pathname.slice('/dev/'.length) || 'index.html');
    if (!path.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path });
  });
  await page.addInitScript(() => {
    localStorage.setItem('exams_semestr1.dev.welcome.seen.v1', '1');
    const draws = window.draws = { total: 0, top: 0, bottom: 0, lens: 0, last: 0 };
    const textures = new WeakSet();
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawArrays;
    gl.drawArrays = function (...args) {
      draws.total++;
      textures.add(this.canvas);
      return draw.apply(this, args);
    };
    const ctx = CanvasRenderingContext2D.prototype;
    const copy = ctx.drawImage;
    ctx.drawImage = function (source, ...args) {
      if (textures.has(source)) {
        const parent = this.canvas.parentElement;
        if (parent?.matches('.phone-toolbar')) draws.top++;
        if (parent?.matches('.study-tabbar [role=tablist]')) {
          if (this.canvas === parent.lastElementChild) draws.lens++;
          else draws.bottom++;
        }
        draws.last = performance.now();
      }
      return copy.call(this, source, ...args);
    };
  });

  await page.goto(origin + '#/physics/2');
  await page.locator('main article .katex').first().waitFor();
  await page.waitForFunction(() => draws.top && draws.bottom);
  await page.evaluate(async () => {
    await document.fonts.ready;
    let quietFrames = 0;
    const deadline = performance.now() + 30000;
    while (quietFrames < 15) {
      if (performance.now() > deadline) throw new Error('Glass did not become idle');
      const current = draws.total;
      await new Promise(requestAnimationFrame);
      quietFrames = current === draws.total && performance.now() - draws.last > 500 ? quietFrames + 1 : 0;
    }
  });
  const before = await page.evaluate(() => ({ ...draws }));
  console.log('Initial WebGL draws', before);
  const during = await page.locator('main').evaluate(async el => {
    for (let i = 1; i <= 48; i++) {
      el.scrollTop = Math.min(i, 48 - i) * 24;
      await new Promise(requestAnimationFrame);
    }
    return { ...draws };
  });
  console.log('Draws through end of scroll', during);
  assert.equal(during.top, before.top, 'Keep the previous toolbar texture while scrolling');
  assert.equal(during.bottom, before.bottom, 'Keep the previous tab bar texture while scrolling');
  await page.waitForFunction(prev => draws.top > prev.top && draws.bottom > prev.bottom, before);
  const settled = await page.evaluate(() => ({ ...draws }));
  await page.getByRole('tab', { name: 'Тренажёр', exact: true }).tap();
  await page.waitForFunction(() => draws.lens > 0 && !document.querySelector('.study-tabbar [data-tracking]'));
  assert.equal(await page.getByRole('tab', { name: 'Тренажёр', exact: true }).getAttribute('aria-selected'), 'true');
  assert.deepEqual(errors, []);
  const after = await page.evaluate(() => draws);
  assert.ok(after.bottom - settled.bottom < after.lens,
    `Expected fewer bar updates than lens updates, got ${after.bottom - settled.bottom} vs ${after.lens}`);
  console.log('PASS mobile WebGL2', { before, during, settled, after });
} finally {
  await browser.close();
}
