import { test, expect } from '@playwright/test';
import {
  button,
  data,
  download,
  importComplete,
  closeSettings,
} from './backup-helpers';
import { validate, parse } from '../../src/data/backup/schema';

test('JSON download, preview, conflicts, explicit replace and csTimer', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(60000);
  const screen = async (name: string) => {
    await page.screenshot({
      path:
        'visual-results/data-' + name + (isMobile ? '-mobile' : '') + '.png',
      animations: 'disabled',
      scale: 'css',
    });
    expect(
      await page
        .getByRole('dialog')
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    ).toBe(true);
  };
  await page.goto('/');
  await expect(page.getByTestId('scramble')).toBeVisible();
  if (isMobile) await button(page, 'Chuyển giao diện sáng').click();
  await expect(button(page, 'Cài đặt')).toBeEnabled();
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  await page.keyboard.press('m');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Thời gian').fill('13.457');
  await dialog.getByLabel('Ghi chú').fill('thử "dữ liệu"');
  await button(page, 'Lưu lượt giải').click();
  await expect(page.getByTestId('solve-count')).toHaveText('1');
  await data(page);
  await screen('overview');
  await button(page, 'Xuất').click();
  await screen('export');
  const text = await download(page);
  const b = validate(parse(text));
  expect(b.solves[0]?.durationMs).toBe(13457);
  await button(page, 'Nhập').click();
  await screen('import');
  const upload = async (body: string) =>
    page.locator('input[type=file]').setInputFiles({
      name: 'data.json',
      mimeType: 'application/json',
      buffer: Buffer.from(body),
    });
  await upload('{"format":"cubision-backup","schemaVersion":50}');
  await expect(dialog.getByRole('alert')).toBeVisible();
  await upload(text);
  await expect(dialog.getByText(/Xem trước ·/)).toBeVisible();
  await screen('preview');
  await button(page, 'Hủy').click();
  const row = b.solves[0]!;
  row.comment = 'updated <script>bad()</script>';
  await upload(JSON.stringify(b));
  await expect(dialog.locator('summary')).toContainText('1');
  await dialog.locator('summary').click();
  await screen('conflict');
  await dialog.getByLabel('Cách nhập').selectOption('replace');
  await expect(button(page, 'Xác nhận nhập')).toBeDisabled();
  await dialog.getByLabel('Tôi đồng ý').check();
  await screen('replace');
  await button(page, 'Xác nhận nhập').click();
  await importComplete(page);
  await button(page, 'Chọn tệp khác').click();
  await page
    .locator('input[type=file]')
    .setInputFiles('tests/fixtures/cstimer.json');
  await expect(dialog.getByText('Chưa hỗ trợ')).toBeVisible();
  await dialog.getByLabel('Tên phiên session1').fill('Imported');
  await screen('cstimer');
  await button(page, 'Xem trước').click();
  await button(page, 'Xác nhận nhập').click();
  await importComplete(page);
  await closeSettings(page);
  if (isMobile) await button(page, 'Lịch sử').click();
  const importedTime = page
    .getByTestId('solve-row')
    .getByRole('button', { name: '13.45', exact: true });
  await expect(importedTime).toBeVisible();
  await expect(importedTime).toBeEnabled();
  await importedTime.click();
  await expect(dialog.locator('textarea')).toHaveValue(row.comment);
  await page.keyboard.press('Escape');
  await page
    .getByLabel('Session', { exact: true })
    .selectOption({ label: 'Imported (3)' });
  await expect(page.getByTestId('solve-count')).toHaveText('3');
  await expect(page.locator('.solve-time')).toHaveText([
    '23.45',
    'DNF',
    '14.34',
  ]);
});
