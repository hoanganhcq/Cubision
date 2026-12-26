import { build } from 'vite';
import { test, expect } from '@playwright/test';
import { manual } from '../../src/features/solves/practice-solve';

test('production UI latency with synthetic local sessions', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto('/');
  const timer = page.getByTestId('timer-surface');
  const cube = page.locator('.cube-net svg use');
  await expect(timer).toHaveAttribute('aria-disabled', 'false');
  const coldScrambleReady = await page.evaluate(() => performance.now());
  await expect(cube).toHaveCount(54);
  const coldPreviewReady = await page.evaluate(() => performance.now());
  const select = page.getByRole('combobox', { name: 'Session', exact: true });
  const sessionId = (await select.getAttribute('data-value')) ?? '';
  const base = manual(12345, 'NONE', 'R U', 'Synthetic benchmark', sessionId);
  let previous = 0;
  for (const size of [100, 1000, 10000, 50000]) {
    await page.evaluate(
      async ({ base, previous, size }) => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('cubision');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          const tx = db.transaction('solves', 'readwrite');
          const store = tx.objectStore('solves');
          for (let i = previous; i < size; i++) {
            store.add({
              ...base,
              id: crypto.randomUUID(),
              durationMs: 10000 + (i % 151),
              solvedAt: new Date(1700000000000 + i * 1000).toISOString(),
            });
          }
          await new Promise<void>((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error);
          });
        } finally {
          db.close();
        }
      },
      { base, previous, size },
    );
    previous = size;
    await page.reload();
    await expect(page.getByTestId('solve-count')).toHaveText(String(size));
    const warmSessionReady = await page.evaluate(() => performance.now());
    await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
    const before = await page.getByTestId('solve-row').first().innerText();
    const pageStart = performance.now();
    await page.getByText('Cũ hơn', { exact: true }).click();
    await expect(page.getByTestId('solve-row').first()).not.toHaveText(before);
    const paginationMs = performance.now() - pageStart;
    const openStart = performance.now();
    await page.getByRole('button', { name: 'Thống kê', exact: true }).click();
    await expect(page.locator('.plot canvas')).toHaveCount(3);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    console.log(
      JSON.stringify({
        size,
        coldScrambleReady,
        coldPreviewReady,
        warmSessionReady,
        paginationMs,
        dashboardCanvasMs: performance.now() - openStart,
      }),
    );
  }
});

test('measure real IndexedDB throughput and main-thread frames while transferring', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto('/');
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  const bundled = await build({
    configFile: false,
    define: {
      'import.meta.env.APP_VERSION': JSON.stringify(
        process.env.npm_package_version ?? '0.1.0',
      ),
    },
    build: {
      write: false,
      lib: {
        entry: 'tests/bench/transfer.ts',
        formats: ['es'],
        fileName: 'bench',
      },
    },
  });
  const output = Array.isArray(bundled) ? bundled[0] : bundled;
  if (!output || !('output' in output)) throw Error('Missing benchmark worker');
  const chunk = output.output.find((c) => c.type === 'chunk' && c.isEntry);
  if (!chunk || chunk.type !== 'chunk') throw Error('Missing benchmark code');
  for (const size of [100, 1000, 10000, 50000]) {
    const result = await page.evaluate(
      ({ n, code }) =>
        new Promise<Record<string, number>>((resolve, reject) => {
          const url = URL.createObjectURL(
            new Blob([code], { type: 'application/javascript' }),
          );
          const worker = new Worker(url, {
            type: 'module',
          });
          let last = performance.now(),
            worst = 0,
            frames = 0,
            id = 0;
          function sample() {
            const now = performance.now();
            worst = Math.max(worst, now - last);
            last = now;
            frames++;
            id = requestAnimationFrame(sample);
          }
          sample();
          let stats: Record<string, number> = {};
          worker.onerror = (e) => reject(Error(e.message));
          worker.onmessage = ({ data }) => {
            if (data.error) reject(Error(data.error));
            else if (data === 'closed') {
              worker.terminate();
              URL.revokeObjectURL(url);
              cancelAnimationFrame(id);
              resolve({ ...stats, frames, maxFrameGapMs: worst });
            } else stats = data;
          };
          worker.postMessage(n);
        }),
      { n: size, code: chunk.code },
    );
    expect(result.n).toBe(size);
    console.log(JSON.stringify(result));
  }
});
