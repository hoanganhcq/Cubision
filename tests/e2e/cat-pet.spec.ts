import { expect, test, type Page } from '@playwright/test';
import { appReady } from './backup-helpers';

const layer = (page: Page) => page.locator('.cat-pet-layer');
const canvas = (page: Page) => page.locator('.cat-pet-canvas');
const stage = (page: Page) => page.locator('.timer-stage');
const KEY = 'cubision.catPet';

// Counts animation-frame callbacks so tests can tell whether a loop runs.
async function countFrames(page: Page) {
  await page.addInitScript(() => {
    const native = window.requestAnimationFrame.bind(window);
    const counter = window as unknown as { __frames: number };
    counter.__frames = 0;
    window.requestAnimationFrame = (callback) =>
      native((time) => {
        counter.__frames++;
        callback(time);
      });
  });
}
const framesDuring = async (page: Page, ms: number) => {
  const start = await page.evaluate(
    () => (window as unknown as { __frames: number }).__frames,
  );
  await page.waitForTimeout(ms);
  const end = await page.evaluate(
    () => (window as unknown as { __frames: number }).__frames,
  );
  return end - start;
};

async function openCatSettings(page: Page) {
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cài đặt' });
  await dialog.getByRole('button', { name: 'Mèo cưng', exact: true }).click();
  return dialog;
}

const engineRequests = (page: Page) => {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (/browser-pet|cat-pet\/vendor|laser-pointer/.test(request.url()))
      urls.push(request.url());
  });
  return urls;
};

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'Cat Pet needs a fine pointer');

  test('is off by default, lazy-loads, toggles cleanly and persists', async ({
    page,
  }) => {
    await countFrames(page);
    const requests = engineRequests(page);
    await page.goto('/');
    await appReady(page);
    await expect(layer(page)).toBeHidden();
    await page.mouse.move(200, 200);
    expect(await framesDuring(page, 600)).toBeLessThan(10);
    expect(requests).toEqual([]);

    const dialog = await openCatSettings(page);
    const enable = dialog.getByLabel('Bật mèo cưng');
    await expect(enable).not.toBeChecked();
    await expect(dialog.getByLabel('Kích thước mèo · 82 px')).toBeDisabled();
    for (let i = 0; i < 4; i++) {
      await enable.check();
      await expect(canvas(page)).toHaveAttribute('data-state', /.+/);
      await enable.uncheck();
      await expect(layer(page)).toBeHidden();
      await expect(canvas(page)).not.toHaveAttribute('data-state', /.+/);
    }
    expect(requests.length).toBeGreaterThan(0);
    await page.waitForTimeout(200);
    // Disabled again: no engine loop is left behind.
    expect(await framesDuring(page, 600)).toBeLessThan(10);
    await enable.check();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    await expect(layer(page)).toHaveCount(1);
    await expect(page.locator('.cat-pet-canvas')).toHaveCount(1);
    const fps = (await framesDuring(page, 1000)) / 1;
    expect(fps).toBeGreaterThan(20);
    test.info().annotations.push({
      type: 'raf-per-second',
      description: String(fps),
    });

    // Overlay never intercepts pointer input.
    await expect(layer(page)).toHaveCSS('pointer-events', 'none');
    await expect(layer(page)).toHaveCSS('position', 'fixed');
    const hit = await page.evaluate(() => {
      const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return !!el?.closest('.cat-pet-layer');
    });
    expect(hit).toBe(false);
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Cài đặt' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Backing store follows viewport and devicePixelRatio (capped at 2).
    await page.setViewportSize({ width: 900, height: 640 });
    await expect
      .poll(() =>
        canvas(page).evaluate((el: HTMLCanvasElement) => [el.width, el.height]),
      )
      .toEqual(
        await page.evaluate(() => {
          const r = Math.min(devicePixelRatio || 1, 2);
          return [Math.ceil(innerWidth * r), Math.ceil(innerHeight * r)];
        }),
      );

    // The cat walks towards the pointer.
    for (let x = 100; x <= 800; x += 20) await page.mouse.move(x, 420);
    await expect(canvas(page)).toHaveAttribute(
      'data-state',
      /walk|run|trot|turn/,
    );

    await page.reload();
    await appReady(page);
    await expect(canvas(page)).toHaveAttribute('data-state', /.+/);
    expect(
      await page.evaluate((key) => localStorage.getItem(key), KEY),
    ).toContain('"enabled":true');
  });

  test('hides during inspection and solve without changing the timer', async ({
    page,
  }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ enabled: true }));
    }, KEY);
    await page.goto('/');
    await appReady(page);
    await expect(layer(page)).toHaveAttribute('data-visible', '');
    await page.getByLabel('Inspection 15s').check();
    const surface = page.getByTestId('timer-surface');
    await surface.focus();
    await page.keyboard.press('Space');
    await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
    await expect(layer(page)).not.toHaveAttribute('data-visible', '');
    await page.keyboard.down('Space');
    await expect(stage(page)).toHaveAttribute('data-state', 'READY');
    await page.keyboard.up('Space');
    await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
    await expect(layer(page)).not.toHaveAttribute('data-visible', '');
    await expect(canvas(page)).toBeHidden();
    await page.keyboard.press('Space');
    await expect(stage(page)).toHaveAttribute('data-state', 'STOPPED');
    await expect(page.getByTestId('solve-count')).toHaveText('1');
    await expect(layer(page)).toHaveAttribute('data-visible', '');

    // Opt out of hiding: the cat stays during the next solve.
    const dialog = await openCatSettings(page);
    await dialog.getByLabel('Ẩn khi đang giải').uncheck();
    await dialog.getByLabel('Ẩn khi inspection').uncheck();
    await page.keyboard.press('Escape');
    await page.getByLabel('Inspection 15s').uncheck();
    await surface.focus();
    await page.keyboard.down('Space');
    await expect(stage(page)).toHaveAttribute('data-state', 'READY');
    await page.keyboard.up('Space');
    await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
    await expect(layer(page)).toHaveAttribute('data-visible', '');
    await page.keyboard.press('Space');
    await expect(page.getByTestId('solve-count')).toHaveText('2');
  });

  test('laser replaces the Cubision cursor outside dialogs only', async ({
    page,
  }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ enabled: true, laserColor: '#22ccff' }),
      );
    }, KEY);
    await page.goto('/');
    await appReady(page);
    await page.mouse.move(300, 300);
    await page.mouse.move(320, 310);
    await expect(layer(page)).toHaveAttribute('data-laser-active', 'true');
    await expect(page.locator('.laser-pointer')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute(
      'data-cubision-cursor',
      'hidden',
    );
    const dialog = await openCatSettings(page);
    await page.mouse.move(330, 320);
    await expect(page.locator('html')).toHaveAttribute(
      'data-cubision-cursor',
      'custom',
    );
    await dialog.getByLabel('Kiểu con trỏ').selectOption('cubision');
    await expect(page.locator('.laser-pointer')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.mouse.move(340, 330);
    await expect(page.locator('html')).toHaveAttribute(
      'data-cubision-cursor',
      'custom',
    );
    await openCatSettings(page);
    await page
      .getByRole('dialog', { name: 'Cài đặt' })
      .getByLabel('Kiểu con trỏ')
      .selectOption('system');
    await page.keyboard.press('Escape');
    await page.mouse.move(350, 340);
    await expect(page.locator('html')).not.toHaveAttribute(
      'data-cubision-cursor',
      /.*/,
    );
  });

  test('runs in Battle and survives route changes', async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ enabled: true }));
    }, KEY);
    await page.goto('/battle');
    await expect(canvas(page)).toHaveAttribute('data-state', /.+/);
    await expect(layer(page)).toHaveAttribute('data-visible', '');
    await page.goBack().catch(() => undefined);
    await page.goto('/');
    await appReady(page);
    await expect(page.locator('.cat-pet-canvas')).toHaveCount(1);
    await expect(canvas(page)).toHaveAttribute('data-state', /.+/);
  });
});

test('never runs on a touch-only device', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch-only emulation');
  const requests = engineRequests(page);
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ enabled: true }));
  }, KEY);
  await page.goto('/');
  await appReady(page);
  await expect(layer(page)).toBeHidden();
  expect(requests).toEqual([]);
  const dialog = await openCatSettings(page);
  await expect(
    dialog.getByText('Mèo cưng cần chuột, trackpad hoặc bút.'),
  ).toBeVisible();
});
