import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { button, data } from './backup-helpers';

const first = 'playwright-report/release-a';
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

test('waiting update across builds waits for solve, user consent and other tabs', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(
    !existsSync(join(first, 'sw.js')),
    'Save a previous production build under playwright-report/release-a',
  );
  test.setTimeout(90000);
  let root = first;
  const server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    const file = path === '/' ? 'index.html' : path.slice(1);
    try {
      if (!/^[\w.\-/]+$/.test(file) || file.includes('..')) throw Error();
      const body = await readFile(join(root, file));
      res.writeHead(200, {
        'content-type': types[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw Error();
    const url = 'http://127.0.0.1:' + addr.port;
    await page.goto(url);
    const ready = page.locator('.offline-state[data-ready=true]');
    await expect(ready).toBeVisible();
    const timer = page.getByTestId('timer-surface');
    const stage = page.locator('.timer-stage');
    await expect(timer).toHaveAttribute('aria-disabled', 'false');
    await timer.focus();
    await page.keyboard.down('Space');
    await expect(stage).toHaveAttribute('data-state', 'READY');
    await page.keyboard.up('Space');
    await expect(stage).toHaveAttribute('data-state', 'RUNNING');
    root = 'dist';
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await page.waitForFunction(
      async () => !!(await navigator.serviceWorker.ready).waiting,
    );
    await expect(stage).toHaveAttribute('data-state', 'RUNNING');
    const update = button(page, 'Cập nhật ngay');
    await expect(update).toHaveCount(0);
    await page.keyboard.press('Space');
    const count = page.getByTestId('solve-count');
    await expect(count).toHaveText('1');
    await expect(update).toBeVisible();
    await page.screenshot({
      animations: 'disabled',
      path: 'visual-results/update' + (isMobile ? '-mobile' : '') + '.png',
      scale: 'css',
    });
    await button(page, 'Để sau').click();
    await expect(update).toHaveCount(0);
    await data(page);
    await button(page, 'Có bản cập nhật').click();
    const another = await context.newPage();
    await another.goto(url);
    await another.locator('.offline-state[data-ready=true]').waitFor();
    await update.click();
    await expect(page.getByText(/Đóng các tab Cubision khác/)).toBeVisible();
    await another.close();
    await Promise.all([page.waitForEvent('load'), update.click()]);
    await expect(ready).toBeVisible();
    await expect(count).toHaveText('1');
    await expect(update).toHaveCount(0);
    expect(
      await page.evaluate(
        async () => !!(await navigator.serviceWorker.ready).waiting,
      ),
    ).toBe(false);
    await context.setOffline(true);
    await page.reload();
    await expect(ready).toBeVisible();
    await expect(count).toHaveText('1');
    await expect(page.locator('.cube-net svg use')).toHaveCount(54);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
