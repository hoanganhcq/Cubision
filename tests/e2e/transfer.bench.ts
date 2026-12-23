import { test, expect } from '@playwright/test';

test('measure real IndexedDB throughput and main-thread frames while transferring', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto('/');
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  for (const size of [100, 1000, 10000, 50000]) {
    const result = await page.evaluate(
      (n) =>
        new Promise<Record<string, number>>((resolve, reject) => {
          const worker = new Worker('/tests/bench/transfer.ts', {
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
              cancelAnimationFrame(id);
              resolve({ ...stats, frames, maxFrameGapMs: worst });
            } else stats = data;
          };
          worker.postMessage(n);
        }),
      size,
    );
    expect(result.n).toBe(size);
    console.log(JSON.stringify(result));
  }
});
