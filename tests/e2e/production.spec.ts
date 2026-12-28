import { selectSession } from './backup-helpers';
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import {
  button,
  data,
  download,
  importComplete,
  closeSettings,
} from './backup-helpers';
import { validate, parse } from '../../src/data/backup/schema';

for (const language of ['vi', 'en'] as const) {
  for (const theme of ['dark', 'light'] as const) {
    test(`Cat Pet license is readable offline (${language}, ${theme})`, async ({
      page,
      context,
      request,
    }) => {
      const bundled = 'licenses/cat-cursor-pet-MIT.txt';
      const upstream = 'https://github.com/thanhphu3495-hub/cat-Desktop-pet';
      const license = readFileSync(`public/${bundled}`, 'utf8');
      const en = language === 'en';
      const settings = en ? 'Settings' : 'Cài đặt';
      const mit = en ? 'MIT License' : 'Giấy phép MIT';
      for (const path of [bundled, 'third-party/cat-desktop-pet-LICENSE.txt']) {
        const response = await request.get(`/${path}`);
        expect(response.ok()).toBe(true);
        expect(await response.text()).toBe(license);
      }

      await page.goto('/');
      const offline = page.locator('.offline-state');
      await expect(offline).toHaveAttribute('data-ready', 'true', {
        timeout: 25_000,
      });
      await button(page, 'Cài đặt').click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Giao diện').selectOption(theme);
      await dialog.getByLabel('Ngôn ngữ').selectOption(language);
      await button(page, 'Lưu').click();
      const shell = page.locator('.app-shell');
      await expect(shell).toHaveAttribute('data-theme', theme);
      await expect(page.locator('html')).toHaveAttribute('lang', language);

      // No browser tab has opened About before this cold offline reload.
      await context.setOffline(true);
      await page.reload();
      await expect(offline).toHaveAttribute('data-online', 'false');
      await expect(shell).toHaveAttribute('data-theme', theme);
      await button(page, settings).click();
      await dialog
        .getByRole('button', { name: en ? 'Cat Pet' : 'Mèo cưng', exact: true })
        .click();
      await expect(
        dialog.getByRole('link', { name: 'Cat Desktop Pet' }),
      ).toHaveAttribute('href', upstream);
      await expect(dialog.getByRole('link', { name: mit })).toHaveAttribute(
        'href',
        `${upstream}/blob/main/LICENSE`,
      );
      await dialog
        .getByRole('button', { name: en ? 'About' : 'Giới thiệu', exact: true })
        .click();
      await expect(
        dialog.getByRole('heading', {
          name: en ? 'Third-party Licenses' : 'Giấy phép bên thứ ba',
        }),
      ).toBeVisible();
      await expect(
        dialog.getByRole('link', { name: en ? 'Source Code' : 'Mã nguồn' }),
      ).toHaveAttribute('href', upstream);
      await expect(dialog.getByRole('link', { name: mit })).toHaveAttribute(
        'href',
        `${upstream}/blob/main/LICENSE`,
      );
      await dialog
        .getByText(
          en
            ? 'View full license (offline)'
            : 'Xem toàn văn giấy phép (ngoại tuyến)',
          { exact: true },
        )
        .click();
      const fullText = dialog.locator('pre');
      await expect(fullText).toBeVisible();
      await expect(fullText).toHaveJSProperty('textContent', license);
      expect(
        await fullText.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    });
  }
}

test('production install, cold offline dashboard, 100 solves, transfer and reload', async ({
  page,
  context,
  isMobile,
}) => {
  test.setTimeout(240000);
  await page.goto('/');
  const status = page.locator('.offline-state');
  await expect(status).toHaveAttribute('data-ready', 'true', {
    timeout: 25000,
  });
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;
    return (await fetch(link.href)).json();
  });
  expect(manifest).toMatchObject({
    name: 'Cubision',
    display: 'standalone',
    start_url: '/',
    scope: '/',
  });
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192' }),
      expect.objectContaining({ purpose: 'maskable' }),
    ]),
  );
  const cache = await page.evaluate(async () => {
    const key = (await caches.keys()).find((k) =>
      k.startsWith('cubision-precache'),
    );
    if (!key) throw Error('Missing Cubision precache');
    const store = await caches.open(key);
    const files = await store.keys();
    let bytes = 0;
    for (const file of files) {
      const response = await store.match(file);
      if (!response?.ok) throw Error(file.url);
      bytes += (await response.blob()).size;
    }
    return { entries: files.length, bytes };
  });
  console.log('Precache', cache);
  expect(cache.bytes).toBeGreaterThan(0);
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .some((e) => e.name.includes('Dashboard-')),
    ),
  ).toBe(false);
  await context.setOffline(true);
  await page.reload();
  await expect(status).toHaveAttribute('data-ready', 'true');
  await expect(status).toHaveAttribute('data-online', 'false');
  await expect(page.locator('.cube-net svg use')).toHaveCount(54);
  const alg = page.getByTestId('scramble');
  const old = await alg.innerText();
  await button(page, 'Scramble tiếp theo').click();
  await expect(alg).not.toHaveText(old);
  await page.screenshot({
    path: 'visual-results/offline' + (isMobile ? '-mobile' : '') + '.png',
    scale: 'css',
  });
  const timer = page.getByTestId('timer-surface');
  const count = page.getByTestId('solve-count');
  await timer.focus();
  await page.keyboard.press('f');
  await expect(page.locator('.app-shell')).toHaveClass(/focused/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.app-shell')).not.toHaveClass(/focused/);
  await page.getByLabel('Inspection 15s').check();
  await page.getByLabel('Âm báo').check();
  await page.evaluate(() => {
    const make = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const tone = make.call(this);
      const start = tone.start.bind(tone);
      tone.start = (time) => {
        document.body.dataset.cues =
          (document.body.dataset.cues ?? '') + tone.frequency.value + ',';
        start(time);
      };
      return tone;
    };
  });
  await expect(timer).toHaveAttribute('aria-disabled', 'false');
  await timer.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('body')).toHaveAttribute('data-cues', '660,990,', {
    timeout: 18000,
  });
  await button(page, 'Hủy inspection').click();
  await page.getByLabel('Inspection 15s').uncheck();
  for (let i = 1; i <= 100; i++) {
    await expect(timer).toHaveAttribute('aria-disabled', 'false');
    await timer.focus();
    await page.keyboard.down('Space');
    await expect(page.locator('.timer-stage')).toHaveAttribute(
      'data-state',
      'READY',
    );
    await page.keyboard.up('Space');
    await page.keyboard.press('Space');
    await expect(count).toHaveText(String(i));
  }
  await expect(page.locator('.metric strong').first()).not.toHaveText('—');
  const selector = page.getByRole('combobox', { name: 'Session', exact: true });
  const first = (await selector.getAttribute('data-value')) ?? '';
  await button(page, 'Quản lý phiên').click();
  await page.getByLabel('Tên phiên mới').fill('Offline');
  await button(page, 'Tạo phiên').click();
  await expect(count).toHaveText('0');
  await selectSession(page, first);
  await expect(count).toHaveText('100');
  await button(page, 'Lịch sử').click();
  await expect(page.getByTestId('solve-row')).toHaveCount(30);
  await button(page, 'Thống kê').click();
  await expect(page.locator('.plot canvas')).toHaveCount(3);
  await data(page);
  await button(page, 'Xuất').click();
  const json = await download(page);
  expect(validate(parse(json)).solves).toHaveLength(100);
  await button(page, 'CSV').click();
  expect((await download(page)).trim().split('\r\n')).toHaveLength(101);
  await button(page, 'Nhập').click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'offline.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  });
  await button(page, 'Xác nhận nhập').click();
  await importComplete(page);
  await closeSettings(page);
  await page.reload();
  await expect(count).toHaveText('100');
  if (isMobile) {
    await button(page, 'Xem trước cube').click();
    await expect(
      page.getByRole('dialog').locator('.cube-net svg'),
    ).toBeVisible();
    await page.keyboard.press('Escape');
  } else {
    await expect(page.locator('.cube-net svg')).toBeVisible();
  }
  await page.keyboard.press('m');
  await page.getByRole('dialog').getByLabel('Thời gian').fill('12.345');
  await button(page, 'Lưu lượt giải').click();
  await expect(count).toHaveText('101');
  await context.setOffline(false);
  await expect(status).toHaveAttribute('data-online', 'true');
});
