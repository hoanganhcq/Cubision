import { expect, test } from '@playwright/test';

test('validates, previews, persists, resets and removes a local background', async ({
  page,
}) => {
  await page.goto('/');
  const panels = page.locator('.workspace .history-panel');
  const navigation = page.locator('.main-nav');
  const actions = page.locator('.header-actions');
  const scramble = page.locator('.scramble-panel');
  await expect(panels).toHaveCSS('backdrop-filter', 'none');
  const dialog = page.getByRole('dialog', { name: 'Cài đặt' });
  const open = async () => {
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await dialog.getByRole('button', { name: 'Hiển thị', exact: true }).click();
  };
  await open();
  const input = dialog.locator('input[type=file]');
  await input.setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg></svg>'),
  });
  await expect(dialog.getByRole('alert')).toContainText('Định dạng');

  const oversized = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 2800;
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await input.setInputFiles({
    name: 'oversized.png',
    mimeType: 'image/png',
    buffer: Buffer.from(oversized, 'base64'),
  });
  await expect(dialog.getByRole('alert')).toContainText('8,3 megapixel');

  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 10;
    canvas.height = 10;
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  const filename = `local-${'very-long-filename-'.repeat(8)}.png`;
  await input.setInputFiles({
    name: filename,
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  });
  const item = dialog.getByRole('button', { name: /local-very-long-.*MB/ });
  await expect(item).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('.preview img')).toHaveJSProperty(
    'naturalWidth',
    10,
  );
  await dialog.getByLabel('Độ sáng').focus();
  await page.keyboard.press('Home');
  await expect(dialog.locator('.preview img')).toHaveCSS(
    'filter',
    /brightness\(0\)/,
  );
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.reload();
  await expect(page.locator('.ambient-bg img')).toHaveCSS(
    'filter',
    /brightness\(0\)/,
  );
  await expect(panels).toHaveCSS('backdrop-filter', 'blur(4px)');
  await expect(navigation).toHaveCSS('backdrop-filter', 'blur(8px)');
  await expect(actions).toHaveCSS('backdrop-filter', 'blur(8px)');
  await expect(scramble).toHaveCSS('backdrop-filter', /blur\(/);
  await page.getByRole('button', { name: 'Chuyển giao diện sáng' }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute(
    'data-theme',
    'light',
  );
  await expect(panels).toHaveCSS('backdrop-filter', 'blur(4px)');
  await expect(scramble).toHaveCSS('backdrop-filter', /blur\(/);

  await page.getByLabel('Inspection 15s').check();
  const timer = page.getByTestId('timer-surface');
  const dial = timer.locator('.timer-dial');
  // The checkbox writes preferences asynchronously. Wait for the timer to
  // consume the committed value before sending a single, non-retried key.
  await expect(timer).toHaveAttribute('aria-disabled', 'false');
  await expect(timer).toHaveAttribute('aria-label', /inspect/i);
  await timer.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'INSPECTING',
  );
  await expect(dial).toHaveCSS('backdrop-filter', 'blur(8px)');
  await expect(dial).toHaveCSS('border-radius', '50%');
  await page.keyboard.press('Escape');
  await expect(dial).toHaveCSS('backdrop-filter', 'none');

  await open();
  await dialog.getByRole('button', { name: 'Đặt lại mặc định' }).click();
  await expect(page.locator('.ambient-aurora')).toBeAttached();
  await expect(panels).toHaveCSS('backdrop-filter', 'none');
  await expect(navigation).toHaveCSS('backdrop-filter', 'none');
  await expect(actions).toHaveCSS('backdrop-filter', 'none');
  await expect(scramble).toHaveCSS('backdrop-filter', 'none');
  await expect(item).toHaveAttribute('aria-pressed', 'false');
  await item.click();
  const remove = dialog.getByRole('button', {
    name: `Xóa hình nền: ${filename}`,
    exact: true,
  });
  await expect(remove).toBeInViewport({ ratio: 1 });
  await remove.click();
  await expect(item).toHaveCount(0);
  await expect(page.locator('.ambient-aurora')).toBeAttached();
});

test('plays one muted video and falls back to a still for reduced motion', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cài đặt' });
  await dialog.getByRole('button', { name: 'Hiển thị', exact: true }).click();
  await dialog
    .locator('input[type=file]')
    .setInputFiles('tests/fixtures/background-vp8.webm');
  const preview = dialog.locator('.preview video');
  await expect(preview).toHaveJSProperty('paused', false);
  await expect(preview).toHaveJSProperty('videoWidth', 2160);
  await expect(preview).toHaveJSProperty('videoHeight', 3840);
  await expect(preview).toHaveJSProperty('muted', true);
  await expect(page.locator('.app-shell video')).toHaveCount(1);
  await dialog.getByLabel('Tốc độ phát').focus();
  await page.keyboard.press('End');
  await expect(preview).toHaveJSProperty('playbackRate', 2);
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  const ambient = page.locator('.ambient-bg video');
  await expect(ambient).toHaveJSProperty('paused', false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(ambient).toHaveCount(0);
  await expect(page.locator('.ambient-bg img')).toHaveJSProperty(
    'naturalHeight',
    960,
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(ambient).toHaveJSProperty('paused', false);
  await page.getByLabel('Inspection 15s').check();
  const surface = page.getByTestId('timer-surface');
  await expect(surface).toHaveAttribute('aria-disabled', 'false');
  await expect(surface).toHaveAttribute('aria-label', /inspection/i);
  await surface.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'INSPECTING',
  );
  await expect(ambient).toHaveJSProperty('paused', false);
  await page.keyboard.down('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'READY',
  );
  await page.keyboard.up('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'RUNNING',
  );
  await expect(ambient).toHaveJSProperty('paused', false);
  await page.keyboard.press('Space');
  await expect(ambient).toHaveJSProperty('paused', false);
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await dialog.getByRole('button', { name: 'Hiển thị', exact: true }).click();
  await dialog.getByLabel('Tạm dừng khi giải').check();
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await surface.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'INSPECTING',
  );
  await page.keyboard.down('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'READY',
  );
  await page.keyboard.up('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'RUNNING',
  );
  await expect(ambient).toHaveJSProperty('paused', true);
  await page.keyboard.press('Space');
  await expect(ambient).toHaveJSProperty('paused', false);
});

test('side panels can be hidden and restored independently', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Side panels are not shown on narrow mobile screens.');
  await page.goto('/');
  const history = page.locator('#solve-history-panel');
  const preview = page.locator('#timer-cube-preview');
  const statistics = page.locator('#timer-session-statistics');
  const toggleHistory = page.locator('.history-frame .panel-toggle');
  const togglePreview = page.locator('.preview-frame .panel-toggle');
  const toggleStatistics = page.locator('.statistics-frame .panel-toggle');

  await expect(toggleHistory).toBeVisible();
  const viewportWidth = await page.evaluate(
    () => document.documentElement.clientWidth,
  );
  await toggleHistory.click();
  await expect(history).toBeHidden();
  await expect(toggleHistory).toBeVisible();
  expect((await toggleHistory.boundingBox())!.x).toBeCloseTo(0, 0);
  await expect(preview).toBeVisible();
  await expect(statistics).toBeVisible();
  await expect(toggleHistory).toHaveAttribute('aria-expanded', 'false');
  await togglePreview.press('Enter');
  await expect(preview).toBeHidden();
  await expect(togglePreview).toBeVisible();
  const previewHandle = (await togglePreview.boundingBox())!;
  expect(previewHandle.x + previewHandle.width).toBeCloseTo(viewportWidth, 0);
  await expect(statistics).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toggleStatistics.click();
  await expect(statistics).toBeHidden();
  await expect(toggleStatistics).toBeVisible();
  const statisticsHandle = (await toggleStatistics.boundingBox())!;
  expect(statisticsHandle.x + statisticsHandle.width).toBeCloseTo(
    viewportWidth,
    0,
  );
  await expect(statistics).toHaveCSS('transition-duration', '0s');
  await togglePreview.click();
  await expect(preview).toBeVisible();
  await expect(history).toBeHidden();
  await expect(statistics).toBeHidden();
  await toggleHistory.click();
  await toggleStatistics.click();
  await expect(history).toBeVisible();
  await expect(statistics).toBeVisible();
});
