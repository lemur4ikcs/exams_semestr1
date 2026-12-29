// npm run build && CHROMIUM_PATH=/path/to/chromium node tests/metrika.e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--disable-webgl'] });
const site = 'https://lemur4ikcs.github.io/exams_semestr1/';
const dist = resolve('dist');
const tag = 'https://mc.yandex.ru/metrika/tag.js?id=116265913';

async function check(base, blocked = false) {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === tag) {
      requests.push(url.href);
      // Leave the official loader's queue intact. Never send test visits.
      return blocked ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: '' });
    }
    if (!url.href.startsWith(base)) return route.abort();
    const path = resolve(dist, url.pathname.slice(new URL(base).pathname.length) || 'index.html');
    return path.startsWith(dist + sep) ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(base + '?extra=ignored');
  await page.getByRole('button', { name: 'Продолжить как гость' }).click();
  await page.getByRole('button', { name: 'Физика: открыть теорию' }).click();
  await page.waitForFunction(() => document.title.includes('Билет 1'));
  await page.evaluate(() => { location.hash = '#/physics/2?extra=ignored'; });
  await page.waitForFunction(() => document.title.includes('Билет 2'));
  assert.deepEqual(requests, base === site ? [tag] : []);
  if (base === site && !blocked) {
    const calls = await page.evaluate(() => window.ym.a.map(args => Array.from(args)));
    assert.deepEqual(calls.map(([id, method]) => [id, method]), ['init', 'hit', 'hit', 'hit'].map(m => [116265913, m]));
    assert.equal(calls[0][2].defer, true);
    assert.ok(!calls[0][2].webvisor);
    assert.deepEqual(calls.slice(1).map(call => call[2]), [site, site + '#/physics/1', site + '#/physics/2']);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS', base, blocked ? '(blocked)' : '');
}

try {
  await check(site);
  await check(site, true);
  await check(site + 'dev/');
  await check('http://localhost:5173/exams_semestr1/');
} finally {
  await browser.close();
}
