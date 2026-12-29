import { expect, test, type Page } from '@playwright/test';
import { appReady } from './backup-helpers';

const layer = (page: Page) => page.locator('.cat-pet-layer');
const canvas = (page: Page) => page.locator('.cat-pet-canvas');
const stage = (page: Page) => page.locator('.timer-stage');
const KEY = 'cubision.catPet';

test('appearance preview and selection persist', async ({ page }) => {
  await page.goto('/');
  await appReady(page);
  const dialog = await openCatSettings(page);
  const select = dialog.getByLabel('Ngoại hình');
  await expect(select.locator('option')).toHaveCount(12);
  const preview = dialog.locator('canvas');
  await expect
    .poll(() =>
      preview.evaluate((el: HTMLCanvasElement) =>
        el
          .getContext('2d')!
          .getImageData(0, 0, el.width, el.height)
          .data.some((v, i) => i % 4 === 3 && v > 0),
      ),
    )
    .toBe(true);
  const original = await preview.evaluate((el: HTMLCanvasElement) =>
    el.toDataURL(),
  );
  await select.selectOption('kitsune');
  await expect
    .poll(() => preview.evaluate((el: HTMLCanvasElement) => el.toDataURL()))
    .not.toBe(original);
  await page.reload();
  await appReady(page);
  await openCatSettings(page);
  await expect(select).toHaveValue('kitsune');
});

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
  test.skip(({ isMobile }) => isMobile, 'Desktop cursor behavior');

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
    // Verify successive pet paints, independently of the runner's frame rate.
    await canvas(page).evaluate(
      (el: HTMLCanvasElement) =>
        new Promise<void>((resolve) => {
          const ctx = el.getContext('2d')!;
          const clear = ctx.clearRect;
          let paints = 0;
          ctx.clearRect = (...args) => {
            clear.apply(ctx, args);
            if (++paints === 3) {
              ctx.clearRect = clear;
              resolve();
            }
          };
        }),
    );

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
    await expect(layer(page)).toHaveJSProperty('popover', 'manual');
    expect(
      await layer(page).evaluate((el) => el.matches(':popover-open')),
    ).toBe(true);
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
    const area = page.getByTestId('scramble');
    await area.dispatchEvent('pointerdown', {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 7,
      clientX: 70,
      clientY: 70,
    });
    await expect(layer(page)).not.toHaveAttribute('data-laser-active', 'true');
    await area.dispatchEvent('pointerup', {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 7,
      clientX: 70,
      clientY: 70,
    });
    await expect
      .poll(async () => (await paintedPosition(page)).x)
      .toBeLessThan(150);
    await area.dispatchEvent('pointermove', {
      pointerType: 'pen',
      isPrimary: true,
      pointerId: 8,
      clientX: 700,
      clientY: 300,
    });
    await expect
      .poll(async () => (await paintedPosition(page)).x)
      .toBeGreaterThan(600);
    await page.mouse.move(325, 310);
    await expect(layer(page)).toHaveAttribute('data-laser-active', 'true');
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

// Sample actual painted pixels, not just the pointer target or visible canvas.
async function paintedPosition(page: Page) {
  return canvas(page).evaluate((el: HTMLCanvasElement) => {
    const { width, height } = el;
    const pixels = el.getContext('2d')!.getImageData(0, 0, width, height).data;
    let x = 0,
      y = 0,
      count = 0;
    for (let row = 0; row < height; row += 4) {
      for (let col = 0; col < width; col += 4) {
        if (pixels[(row * width + col) * 4 + 3]! < 100) continue;
        x += col;
        y += row;
        count++;
      }
    }
    return {
      x: ((x / count) * innerWidth) / width,
      y: ((y / count) * innerHeight) / height,
    };
  });
}

test.describe('touch', () => {
  test.describe.configure({ timeout: 65000 });
  test.skip(({ isMobile }) => !isMobile, 'Touch device');
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await appReady(page);
    const dialog = await openCatSettings(page);
    await expect(dialog.getByLabel('Kiểu con trỏ')).toHaveCount(0);
    await expect(dialog.getByLabel('Kích thước mèo · 56 px')).toBeDisabled();
    await dialog.getByLabel('Bật mèo cưng').check();
    await expect(dialog.getByLabel('Chế độ hoạt động')).toHaveValue('auto');
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    await expect(canvas(page)).toHaveAttribute('data-state', /.+/);
    await expect(canvas(page)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator('.laser-pointer')).toHaveCount(0);
  });

  test('tap, drag, long press, cancel, multi-touch and rotation', async ({
    page,
  }) => {
    const area = page.getByTestId('scramble');
    const box = (await area.boundingBox())!;
    const x = Math.round(box.x + 35);
    const y = Math.round(box.y + box.height / 2);
    const end = Math.round(box.x + box.width - 35);
    const send = (type: string, clientX: number, id = 1) =>
      area.dispatchEvent(type, {
        pointerType: 'touch',
        pointerId: id,
        isPrimary: id === 1,
        clientX,
        clientY: y,
      });
    await page.touchscreen.tap(x, y);
    await expect
      .poll(async () => (await paintedPosition(page)).x)
      .toBeLessThan(x + 65);
    await send('pointerdown', x);
    await send('pointermove', end - 40);
    await expect
      .poll(async () => (await paintedPosition(page)).x)
      .toBeGreaterThan(end - 95);
    await send('pointerup', end);
    await expect
      .poll(async () => (await paintedPosition(page)).y)
      .toBeLessThan(y - 25);
    await send('pointerdown', x);
    await expect(canvas(page)).toHaveAttribute('data-state', 'pawRight');
    await send('pointerup', x);
    await send('pointerdown', end);
    await send('pointercancel', end);
    await send('pointerdown', end);
    await send('pointerdown', end, 2);
    await send('pointerup', end, 2);
    await send('pointerup', end);
    await page.waitForTimeout(650);
    expect((await paintedPosition(page)).x).toBeLessThan(x + 65);
    const viewport = page.viewportSize()!;
    await page.setViewportSize({
      width: viewport.height,
      height: viewport.width,
    });
    await expect
      .poll(() =>
        canvas(page).evaluate((el: HTMLCanvasElement) => {
          const ratio = Math.min(devicePixelRatio, 1.5);
          return (
            el.width === Math.ceil(innerWidth * ratio) &&
            el.height === Math.ceil(innerHeight * ratio)
          );
        }),
      )
      .toBe(true);
    await expect
      .poll(async () => (await paintedPosition(page)).y)
      .toBeLessThan(viewport.width);
  });

  test('modes persist; idle ignores taps and free roam moves then rests', async ({
    page,
  }) => {
    const dialog = await openCatSettings(page);
    const mode = dialog.getByLabel('Chế độ hoạt động');
    await mode.selectOption('idle');
    await page.reload();
    await appReady(page);
    await expect(canvas(page)).toHaveAttribute('data-state', /.+/);
    await page.getByTestId('scramble').tap();
    await page.waitForTimeout(650);
    const middle = page.viewportSize()!.height / 2;
    expect((await paintedPosition(page)).y).toBeGreaterThan(middle - 50);
    await openCatSettings(page);
    await expect(mode).toHaveValue('idle');
    await mode.selectOption('roam');
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    await expect(canvas(page)).toHaveAttribute('data-state', /walk|run/);
    await expect(canvas(page)).toHaveAttribute(
      'data-state',
      /sit|lieDown|sleep/,
      { timeout: 25000 },
    );
  });

  test('renders at most 30 frames per second and Auto takes a walk after inactivity', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Measure the mobile Chromium canvas');
    const fps = await canvas(page).evaluate(async (el: HTMLCanvasElement) => {
      const ctx = el.getContext('2d')!;
      const clear = ctx.clearRect.bind(ctx);
      let renders = 0;
      ctx.clearRect = (...args) => {
        renders++;
        clear(...args);
      };
      const start = performance.now();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      ctx.clearRect = clear;
      return (renders * 1000) / (performance.now() - start);
    });
    expect(fps).toBeGreaterThan(0);
    expect(fps).toBeLessThanOrEqual(31);
    const start = await paintedPosition(page);
    await expect
      .poll(
        async () => {
          const current = await paintedPosition(page);
          return Math.hypot(current.x - start.x, current.y - start.y);
        },
        { timeout: 20000 },
      )
      .toBeGreaterThan(45);
  });

  test('native horizontal drag, scroll and timer hold take priority', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Native multi-step touch via CDP');
    const cdp = await context.newCDPSession(page);
    const send = (
      type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
      x = 0,
      y = 0,
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd' || type === 'touchCancel'
            ? []
            : [{ x, y, id: 1 }],
      });
    const area = page.getByTestId('scramble');
    const box = (await area.boundingBox())!;
    const y = box.y + box.height / 2;
    await send('touchStart', box.x + 30, y);
    await send('touchMove', box.x + box.width - 30, y);
    await send('touchEnd');
    await expect
      .poll(async () => (await paintedPosition(page)).x)
      .toBeGreaterThan(box.x + box.width - 95);
    const surface = page.getByTestId('timer-surface');
    const timer = (await surface.boundingBox())!;
    const tx = timer.x + timer.width / 2,
      ty = timer.y + timer.height / 2;
    await send('touchStart', tx, ty);
    await expect(stage(page)).toHaveAttribute('data-state', 'READY');
    await page.waitForTimeout(500);
    expect((await paintedPosition(page)).x).toBeGreaterThan(
      box.x + box.width - 95,
    );
    await send('touchEnd');
    await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
    await expect(canvas(page)).toBeHidden();
    await surface.tap();
    await expect(page.getByTestId('solve-count')).toHaveText('1');
    await expect(canvas(page)).toBeVisible();
    await page.getByLabel('Inspection 15s').check();
    await surface.tap();
    await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
    await expect(canvas(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(canvas(page)).toBeVisible();
    // Force overflow even on tall phone viewports; the browser must scroll.
    await page.addStyleTag({
      content: '.workspace { min-height: 180vh !important; }',
    });
    const before = (await area.boundingBox())!;
    const start = before.y + before.height / 2;
    await send('touchStart', before.x + 30, start);
    await send('touchMove', before.x + 30, start - 40);
    await send('touchMove', before.x + 30, start - 90);
    await send('touchEnd');
    await expect
      .poll(async () => (await area.boundingBox())!.y)
      .toBeLessThan(before.y - 10);
    await cdp.detach();
  });
});
