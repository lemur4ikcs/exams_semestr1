// npm run build && CHROMIUM_PATH=/path/to/chromium node tests/study-ui.e2e.mjs
// Set BROWSER=webkit for Playwright WebKit. All requests stay in the local fixture.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';

const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const webkit = process.env.BROWSER === 'webkit';
const browser = await (webkit ? playwright.webkit : playwright.chromium).launch({
  executablePath: webkit ? process.env.WEBKIT_PATH : process.env.CHROMIUM_PATH,
  args: webkit ? [] : ['--disable-webgl'],
});
const dist = resolve('dist');
const origin = 'https://exam.test/';
const errors = [];

async function scenario(width) {
  const mobile = width < 1024;
  const context = await browser.newContext({
    viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = resolve(dist, url.pathname.slice(1) || 'index.html');
    if (url.origin + '/' !== origin || !path.startsWith(dist + sep)) return route.abort();
    await route.fulfill({ path });
  });
  // Count renderer attempts so a disabled test GPU cannot hide a mobile regression.
  if (webkit || mobile) await context.addInitScript(() => {
    window.glRequests = 0;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      if (name.startsWith('webgl')) {
        window.glRequests++;
        return null;
      }
      return original.call(this, name, ...args);
    };
  });
  const page = await context.newPage();
  context.setDefaultTimeout(webkit ? 30000 : 10000);
  context.on('weberror', err => errors.push(String(err.error())));
  const byName = name => page.getByRole('button', { name, exact: true });
  const main = page.locator('main');
  const route = () => new URL(page.url()).hash;
  const reading = async id => {
    await page.waitForURL(origin + '#/physics/' + id);
    await main.locator('article header').getByText(new RegExp('Билет ' + id + ' из')).first().waitFor();
    await main.locator('.katex').first().waitFor();
  };
  await page.goto(origin);
  await byName('Продолжить как гость').click();
  if (mobile) {
    const search = byName('Поиск билетов');
    const support = byName('Техническая поддержка');
    const left = await search.boundingBox();
    const right = await support.boundingBox();
    assert.ok(left && right && left.y === right.y && left.width === right.width);
    await search.tap();
    const dialog = page.getByRole('dialog', { name: 'Поиск по всем билетам' });
    await dialog.locator('input').waitFor();
    await byName('Закрыть поиск').tap();
    await dialog.waitFor({ state: 'hidden' });
  }
  await byName('Настроить расписание').click();
  await page.locator('#exam-date-physics').fill('2031-06-15');
  await byName('Увеличить цель: Физика').click();
  await byName('Сохранить план').click();
  await byName('Изменить').waitFor();
  await page.reload();
  assert.equal(await byName('Продолжить как гость').count(), 0);
  await byName('Изменить').click();
  assert.equal(await page.locator('#exam-date-physics').inputValue(), '2031-06-15');
  await byName('Отмена').click();
  await byName('Физика: открыть теорию').click();
  await reading(1);
  const checkPhoneBar = async (withTickets = true) => {
    const viewportWidth = page.viewportSize().width;
    const controls = await page.locator('.phone-toolbar [data-glass-host]:visible').evaluateAll(nodes =>
      nodes.map(el => ({ label: el.getAttribute('aria-label'), ...el.getBoundingClientRect().toJSON() })),
    );
    assert.equal(controls.length, withTickets ? 6 : 5);
    assert.deepEqual(controls.slice(-3).map(item => item.label), [
      'Поиск по всем билетам', 'Техническая поддержка', 'Настройки: аккаунт, чтение и тема',
    ]);
    const subject = controls.at(-4);
    assert.ok(Math.abs((subject.left + subject.right - viewportWidth) / 2) < 0.1);
    const minWidth = viewportWidth < 390 ? 36 : 44;
    assert.ok(controls.every(item => item.width >= minWidth && item.height >= 44 && item.top === controls[0].top));
    const gaps = controls.slice(1).map((item, i) => item.left - controls[i].right);
    assert.ok(Math.min(...gaps) > 0 && Math.max(...gaps) - Math.min(...gaps) < 1);
    assert.ok(Math.abs(controls[0].left - (viewportWidth - controls.at(-1).right)) < 1);
  };
  if (mobile) {
    await checkPhoneBar();
    // A native CSS surface must still follow a drag and settle on the chosen tab.
    const tab = name => page.getByRole('tab', { name, exact: true });
    const from = await tab('Теория').boundingBox();
    const to = await tab('Тренажёр').boundingBox();
    const y = from.y + from.height / 2;
    await page.mouse.move(from.x + from.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, y, { steps: 4 });
    const lens = page.locator('.study-tabbar [data-glass-highlight]');
    await page.waitForFunction(() => !!document.querySelector('.study-tabbar [data-lifted]'));
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('.study-tabbar [data-tracking]'));
    const settled = await lens.boundingBox();
    assert.ok(Math.abs(settled.x + settled.width / 2 - to.x - to.width / 2) < 1);
    assert.equal(await tab('Тренажёр').getAttribute('aria-selected'), 'true');
    await byName('Домой').waitFor();
    await checkPhoneBar(false);
    await tab('Теория').tap();
    await reading(1);
    await tab('Тренажёр').tap();
    await byName('Домой').tap();
    await byName('Физика: открыть теорию').tap();
    await reading(1);
    await main.evaluate(el => { el.scrollTop = 320; });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('header')).opacity === '0');
    await main.evaluate(async el => {
      for (let i = 0; i < 8; i++) {
        el.scrollTop -= 3;
        await new Promise(requestAnimationFrame);
      }
    });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('header')).opacity === '1');
    await page.setViewportSize({ width: 844, height: 320 });
    await checkPhoneBar();
    await byName('Открыть оглавление билетов').tap();
    const list = page.locator('.mobile-toc-popover .apple-scroll');
    await list.waitFor();
    assert.ok(await list.evaluate(el => el.clientHeight > 90));
    await page.keyboard.press('ArrowRight');
    assert.equal(route(), '#/physics/1');
  }
  const filter = page.getByLabel('Фильтр списка билетов');
  await filter.fill('№ 2');
  const rows = page.locator(mobile ? '.mobile-toc-popover .apple-scroll button' : 'aside .apple-scroll button');
  assert.equal(await rows.count(), 1);
  await rows.first().click();
  await reading(2);
  if (mobile) {
    await byName('Закрыть оглавление').waitFor({ state: 'hidden' });
    await page.setViewportSize({ width, height: 844 });
  } else {
    const [homeBox, sidebarBox, searchBox, subjectsBox, supportBox, settingsBox] = await Promise.all([
      byName('На главный экран').boundingBox(),
      byName('Скрыть оглавление').boundingBox(),
      byName('Поиск по всем билетам').boundingBox(),
      page.getByRole('tablist', { name: 'Предметы' }).boundingBox(),
      byName('Техническая поддержка').boundingBox(),
      byName('Настройки: аккаунт, чтение и тема').boundingBox(),
    ]);
    assert.ok(homeBox && sidebarBox && searchBox && subjectsBox && supportBox && settingsBox);
    assert.ok(homeBox.x + homeBox.width < sidebarBox.x && sidebarBox.x + sidebarBox.width < searchBox.x && searchBox.x + searchBox.width < subjectsBox.x);
    assert.ok(subjectsBox.x + subjectsBox.width < supportBox.x && supportBox.x + supportBox.width < settingsBox.x);
    assert.ok(supportBox.width > settingsBox.width + 40);
    assert.equal(Math.round(supportBox.height), Math.round(settingsBox.height));
    assert.equal(Math.round(supportBox.y), Math.round(settingsBox.y));
    await byName('Скрыть оглавление').click();
    await page.keyboard.press('ArrowRight');
    await reading(3);
    await byName('Показать оглавление').waitFor();
    await page.goBack();
    await reading(2);
    await byName('Показать оглавление').waitFor();
  }
  const diagram = main.locator('.diagram-box').first();
  await diagram.focus();
  await page.keyboard.press('Enter');
  const viewer = page.getByRole('dialog', { name: 'Просмотр схемы' });
  await viewer.waitFor();
  await page.keyboard.press('ArrowRight');
  assert.equal(route(), '#/physics/2');
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'hidden' });
  assert.ok(await diagram.evaluate(el => el === document.activeElement));
  await main.evaluate(el => { el.scrollTop = 0; });
  await byName('Настройки: аккаунт, чтение и тема').click();
  await byName('Закрыть настройки').waitFor();
  await page.keyboard.press('ArrowRight');
  if (mobile) assert.ok(await page.evaluate(() => window.glRequests > 0), 'Try WebGL before falling back');
  await page.getByRole('slider').first().press('End');
  await page.waitForFunction(() => localStorage.exam_prep_font_size_v1 === '22');
  assert.equal(route(), '#/physics/2');
  await page.reload();
  await reading(2);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('main .study-prose')).fontSize === '22px');
  await byName('Поиск по всем билетам').click();
  const search = page.getByRole('dialog', { name: 'Поиск по всем билетам' }).locator('input');
  await search.waitFor();
  assert.equal(await search.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
  await search.fill('Асимптоты');
  await page.getByText(/^№95\. Асимптоты/).first().click();
  await page.waitForURL(origin + '#/calculus/exam/95');
  await page.waitForFunction(() => localStorage.exam_calculus_official95_active_v1 === '95');
  await main.locator('.katex').first().waitFor();
  assert.ok(await main.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.evaluate(() => { location.hash = '#/calculus/exam/1'; });
  const figure = main.locator('figure.svg-figure').first();
  await figure.waitFor();
  await figure.evaluate(el => el.click());
  await viewer.waitFor();
  await viewer.locator('svg[viewBox]').last().waitFor();
  await byName('Закрыть схему').click();
  await viewer.waitFor({ state: 'hidden' });

  // A new guest tab may mark a ticket for review without changing the daily log.
  const second = await context.newPage();
  await second.goto(origin + '#/physics/2');
  await page.evaluate(() => { location.hash = '#/physics/2'; });
  await reading(2);
  await second.getByRole('button', { name: 'Повторить', exact: true }).click();
  await byName('На повторении').waitFor();
  await second.close();
  await page.evaluate(() => { location.hash = '#/constructor'; });
  await byName('Физика: открыть теорию').waitFor();
  await context.close();
  console.log('PASS', browser.browserType().name(), width);
}

try {
  for (const width of [320, 1440]) await scenario(width);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
