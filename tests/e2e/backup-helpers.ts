import { expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
export const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });
export async function selectSession(p: Page, value: string, byLabel = false) {
  await p.getByRole('combobox', { name: 'Session', exact: true }).click();
  const option = byLabel
    ? p.getByRole('option', { name: value, exact: true })
    : p.getByRole('option').and(p.locator(`[data-value="${value}"]`));
  await option.click();
}
export async function appReady(p: Page) {
  // The timer's gate combines committed preferences/session, idle state,
  // scramble availability and absence of a blocking data operation.
  await expect(p.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
}
export async function data(p: Page) {
  await expect(p.locator('dialog[open]')).toHaveCount(0);
  await expect(button(p, 'Cài đặt')).toBeEnabled();
  await button(p, 'Cài đặt').click();
  const dialog = p.getByRole('dialog', { name: 'Cài đặt', exact: true });
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole('button', { name: 'Dữ liệu và sao lưu', exact: true })
    .click();
  await expect(dialog.locator('.data-panel')).toBeVisible();
}
export async function importComplete(p: Page) {
  const dialog = p.getByRole('dialog', { name: 'Cài đặt', exact: true });
  await expect(dialog.getByText('Nhập thành công')).toBeVisible();
  // done is displayed before the async committed snapshot has finished loading.
  await expect(
    dialog.getByRole('button', { name: 'Đóng', exact: true }),
  ).toBeEnabled();
}
export async function closeSettings(p: Page) {
  const dialog = p.getByRole('dialog', { name: 'Cài đặt', exact: true });
  await expect(
    dialog.getByRole('button', { name: 'Đóng', exact: true }),
  ).toBeEnabled();
  await p.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}
export async function download(p: Page) {
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    button(p, 'Tạo tệp').click(),
  ]);
  return readFile(await file.path(), 'utf8');
}
