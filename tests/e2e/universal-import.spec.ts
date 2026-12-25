import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  button,
  data,
  download,
  importComplete,
  closeSettings,
} from './backup-helpers';
const raw = readFileSync('tests/fixtures/cstimer-native.txt', 'utf8');
async function begin(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  if (process.env.PREVIEW_BUILD) {
    await expect(page.locator('.offline-state')).toHaveAttribute(
      'data-ready',
      'true',
    );
    await page.context().setOffline(true);
    await page.reload();
    await expect(page.locator('.offline-state')).toHaveAttribute(
      'data-ready',
      'true',
    );
  }
  await data(page);
  await button(page, 'Nhập').click();
}
async function chooseCs(page: Page) {
  await expect(page.locator('.file-info')).toContainText('csTimer');
  await button(page, 'Chọn tất cả phiên tương thích').click();
  await button(page, 'Xác nhận các phiên đã chọn là 3×3').click();
  await page.getByLabel('Tên phiên session3').fill('Nguồn tiếng Việt');
  await page.locator('.session-table').scrollIntoViewIfNeeded();
  await page.screenshot({
    path:
      'visual-results/universal-sessions-' + test.info().project.name + '.png',
    scale: 'css',
    animations: 'disabled',
  });
  expect(
    await page
      .getByRole('dialog')
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBe(true);
  await button(page, 'Xem trước').click();
}
test('native TXT picker and drop, unknown events, persistence, repeated import and independent CSV restore', async ({
  page,
  browser,
  isMobile,
}) => {
  test.setTimeout(90000);
  await begin(page);
  const input = page.locator('input[type=file]');
  await expect(input).toHaveAttribute('accept', /\.csv/);
  await input.setInputFiles({
    name: 'cstimer_20251223.TXT',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('\uFEFF\r\n' + raw),
  });
  await chooseCs(page);
  await page.screenshot({
    path:
      'visual-results/universal-preview' + (isMobile ? '-mobile' : '') + '.png',
    scale: 'css',
    animations: 'disabled',
  });
  await button(page, 'Xác nhận nhập').click();
  await importComplete(page);
  await button(page, 'Mở phiên vừa nhập').click();
  await expect(page.getByTestId('solve-count')).toHaveText('3');
  await expect(page.locator('.solve-time')).toHaveText([
    'DNF',
    '22.97',
    '20.97',
  ]);
  await page.reload();
  await expect(page.getByTestId('solve-count')).toHaveText('3');
  await data(page);
  await button(page, 'Nhập').click();
  const transfer = await page.evaluateHandle((body) => {
    const d = new DataTransfer();
    d.items.add(new File([body], 'native.txt', { type: 'text/plain' }));
    return d;
  }, raw);
  await page
    .locator('.picker')
    .dispatchEvent('drop', { dataTransfer: transfer });
  await transfer.dispose();
  await chooseCs(page);
  await button(page, 'Xác nhận nhập').click();
  await expect(page.getByText(/Lượt trùng bỏ qua: 4/)).toBeVisible();
  await importComplete(page);
  await closeSettings(page);
  await expect(page.getByTestId('solve-count')).toHaveText('3');
  await data(page);
  await button(page, 'Xuất').click();
  await button(page, 'CSV').click();
  const csv = await download(page);
  const fresh = await browser.newContext({
    viewport: page.viewportSize(),
    isMobile,
  });
  try {
    const dest = await fresh.newPage();
    await begin(dest);
    await dest.locator('input[type=file]').setInputFiles({
      name: 'restored.CSV',
      mimeType: '',
      buffer: Buffer.from(csv),
    });
    await expect(dest.locator('.file-info')).toContainText('Cubision CSV');
    await expect(dest.getByText(/CSV không phải backup đầy đủ/)).toBeVisible();
    await button(dest, 'Xem trước').click();
    expect(
      await dest
        .getByLabel('Cách nhập')
        .locator('option[value=replace]')
        .count(),
    ).toBe(0);
    await button(dest, 'Xác nhận nhập').click();
    await importComplete(dest);
    await button(dest, 'Mở phiên vừa nhập').click();
    await dest
      .getByLabel('Session', { exact: true })
      .selectOption({ label: 'Nguồn tiếng Việt (3)' });
    await expect(dest.getByTestId('solve-count')).toHaveText('3');
    await expect(dest.locator('.solve-time')).toHaveText([
      'DNF',
      '22.97',
      '20.97',
    ]);
    await data(dest);
    await button(dest, 'Xuất').click();
    const json = JSON.parse(await download(dest));
    expect(json.solves).toHaveLength(4);
    expect(
      json.solves
        .map((s: { durationMs: number }) => s.durationMs)
        .sort((a: number, b: number) => a - b),
    ).toEqual([20978, 20978, 26237, 2011002]);
    await closeSettings(dest);
    await dest.reload();
    await expect(dest.getByTestId('solve-count')).toHaveText('3');
  } finally {
    await fresh.close();
  }
});
test('selected sessions can map into an existing session; malformed TXT gives a specific error', async ({
  page,
}) => {
  await begin(page);
  await page.locator('input[type=file]').setInputFiles({
    name: 'notes.TXT',
    mimeType: 'text/plain',
    buffer: Buffer.from('not csTimer'),
  });
  await expect(page.getByRole('alert')).toContainText('TXT không chứa');
  await page
    .locator('input[type=file]')
    .setInputFiles('tests/fixtures/cstimer-native.txt');
  await button(page, 'Chọn tất cả phiên tương thích').click();
  await button(page, 'Xác nhận các phiên đã chọn là 3×3').click();
  const select = page.getByLabel('Phiên đích');
  await select.selectOption({ index: 1 });
  await button(page, 'Xem trước').click();
  await button(page, 'Xác nhận nhập').click();
  await importComplete(page);
  await button(page, 'Xem lịch sử').click();
  await expect(page.getByTestId('solve-count')).toHaveText('4');
  await expect(page.getByTestId('solve-row')).toHaveCount(4);
});
