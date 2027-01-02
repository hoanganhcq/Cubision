import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { button, closeSettings, data } from './backup-helpers';
import { parse, validate } from '../../src/data/backup/schema';
import {
  applyAlgToFacelets,
  SOLVED_FACELETS,
} from '../../src/core/cube/smart-cube';

test('reconstruction: JSON checkbox strips gyro, gzip file exports and re-imports gyro', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(60000);
  await page.goto('/');
  await expect(button(page, 'Cài đặt')).toBeEnabled();
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  await page.keyboard.press('m');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Thời gian').fill('9.876');
  await button(page, 'Lưu lượt giải').click();
  await expect(page.getByTestId('solve-count')).toHaveText('1');

  // Turn the saved solve into a smart cube solve with a stored reconstruction.
  const record = {
    version: 1,
    createdAt: '2026-12-30T10:00:00.000Z',
    startFacelets: applyAlgToFacelets(SOLVED_FACELETS, 'R U'),
    moves: ["U'", "R'"],
    moveTimesMs: [0, 400],
    endMs: 420,
    gyroStatus: 'RECORDED',
    gyro: { timesMs: [0, 200], quats: [0, 0, 0, 32767, 0, 16384, 0, 28377] },
  };
  const solveId = await page.evaluate(
    (rec) =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('cubision');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const idb = open.result;
          const tx = idb.transaction(
            ['solves', 'reconstructions'],
            'readwrite',
          );
          const solves = tx.objectStore('solves');
          const all = solves.getAll();
          all.onsuccess = () => {
            const solve = all.result[0];
            solves.put({
              ...solve,
              source: 'SMART_CUBE',
              clockSource: 'DISPATCH',
              penaltyReason: 'NONE',
              scramble: "U' R'",
            });
            tx.objectStore('reconstructions').put({
              ...rec,
              solveId: solve.id,
            });
            tx.oncomplete = () => {
              idb.close();
              resolve(solve.id as string);
            };
          };
        };
      }),
    record,
  );
  await page.reload();
  await expect(page.getByTestId('solve-count')).toHaveText('1');

  await data(page);
  await button(page, 'Xuất').click();
  await expect(page.getByTestId('include-reconstructions')).toBeChecked();
  const [jsonFile] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Tạo tệp').click(),
  ]);
  const backup = validate(parse(await readFile(await jsonFile.path(), 'utf8')));
  expect(backup.reconstructions).toHaveLength(1);
  expect(backup.reconstructions?.[0]).toMatchObject({
    solveId,
    gyroStatus: 'RECORDED',
    gyro: null,
  });

  await page.getByTestId('export-reconstructions').click();
  const [gzFile] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Tạo tệp').click(),
  ]);
  expect(gzFile.suggestedFilename()).toMatch(/\.json\.gz$/);
  const gz = await readFile(await gzFile.path());
  const file = JSON.parse(gunzipSync(gz).toString('utf8')) as {
    format: string;
    items: { solveId: string; gyro: unknown }[];
  };
  expect(file.format).toBe('cubision-reconstructions');
  expect(file.items[0]).toMatchObject({ solveId, gyro: record.gyro });

  // Lose the gyro locally, then restore it from the compressed file.
  await page.evaluate(
    ([id]) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('cubision');
        open.onsuccess = () => {
          const idb = open.result;
          const tx = idb.transaction('reconstructions', 'readwrite');
          const store = tx.objectStore('reconstructions');
          const get = store.get(id!);
          get.onsuccess = () => store.put({ ...get.result, gyro: null });
          tx.oncomplete = () => {
            idb.close();
            resolve();
          };
        };
      }),
    [solveId],
  );
  await button(page, 'Nhập').click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'recon.json.gz',
    mimeType: 'application/gzip',
    buffer: gz,
  });
  const settings = page.getByRole('dialog', { name: 'Cài đặt', exact: true });
  await expect(
    settings.getByText(/Xem trước · Tái hiện \+ gyro/),
  ).toBeVisible();
  await button(page, 'Xác nhận nhập').click();
  await expect(page.getByTestId('reconstruction-import-result')).toContainText(
    'Bổ sung gyro: 1',
  );
  await closeSettings(page);

  // The replay reports the restored gyro.
  if (isMobile) await button(page, 'Lịch sử').click();
  await page
    .getByTestId('solve-row')
    .getByRole('button', { name: '9.87', exact: true })
    .click();
  const details = page.locator('dialog.solve-detail-dialog');
  await expect(details.getByTestId('detail-reconstruction')).toContainText(
    'kèm gyro',
  );
  await details.getByTestId('reconstruction-toggle').click();
  const replay = details.getByTestId('reconstruction-player');
  await expect(replay.getByRole('checkbox', { name: 'Gyro' })).toBeChecked();
  await expect(replay).toContainText('Bước 0/2');

  // Gyro turns the cube ~60° about the vertical axis before the 2nd move:
  // shown as a y' rotation, and the stored (colour) R' is seen as B'.
  const chips = replay.locator('.recon-cfop-card');
  await expect(replay.getByTestId('notation-view')).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(chips.locator('.recon-rot-chip')).toHaveText(["y'"]);
  await expect(chips.locator('[data-move="U\'"]')).toHaveText("U'");
  await expect(chips.locator('[data-move="R\'"]')).toHaveText("B'");
  await replay.getByTestId('notation-color').click();
  await expect(chips.locator('.recon-rot-chip')).toHaveCount(0);
  await expect(chips.locator('[data-move="R\'"]')).toHaveText("R'");
});
