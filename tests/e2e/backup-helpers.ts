import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
export const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true });
export async function data(p: Page) {
  await p.keyboard.press('s');
  await button(p, 'Dữ liệu và sao lưu').click();
}
export async function download(p: Page) {
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    button(p, 'Tạo tệp').click(),
  ]);
  return readFile(await file.path(), 'utf8');
}
