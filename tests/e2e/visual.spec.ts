import { expect, test } from '@playwright/test';
import { appReady } from './backup-helpers';
// Isolated Playwright contexts only; no persistent user browser profile.
test('visual verification of timer, pages and settings', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  await appReady(page);
  const shell = page.locator('.app-shell');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  if (isMobile) {
    await expect(button('Xem trước cube')).toBeVisible();
  } else {
    await expect(page.locator('.cube-net svg')).toBeVisible();
  }
  await page.evaluate(() => document.fonts.ready);
  async function capture(name: string, fullPage = false) {
    await page.evaluate(() =>
      document.getAnimations().forEach((a) => {
        if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
      }),
    );
    await page.screenshot({
      path: 'visual-results/' + name + '.png',
      fullPage,
      animations: 'disabled',
      scale: 'css',
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  async function size(width: number, height: number) {
    await page.setViewportSize({ width, height });
    await capture('timer-' + width + 'x' + height);
  }
  if (isMobile) {
    await size(360, 800);
    await size(375, 812);
    await size(430, 932);
    await size(412, 915);
    await size(768, 1024);
    await size(844, 390);
    await size(390, 844);
    await button('Cài đặt').click();
    await capture('mobile-settings');
    await page.getByRole('dialog').getByRole('button', { name: 'Timer' }).tap();
    await page.getByLabel('Tự động tập trung').check();
    await page.getByLabel('Thời gian giữ').selectOption({ label: '0 ms' });
    await button('Lưu').tap();
    await expect(page.getByTestId('timer-surface')).toBeFocused();
    await page.setViewportSize({ width: 844, height: 390 });
    const surface = page.getByTestId('timer-surface');
    const area = await surface.boundingBox();
    if (!area) throw Error('Missing touch area');
    await surface.tap();
    await expect(shell).toHaveClass(/auto/);
    await capture('landscape-auto');
    await page.touchscreen.tap(
      area.x + area.width * 0.8,
      area.y + area.height / 2,
    );
    await expect(page.getByTestId('solve-count')).toHaveText('1');
    await capture('landscape-stopped');
    return;
  }
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [1024, 768],
    [1366, 768],
    [1536, 864],
    [1920, 1080],
    [2560, 1440],
    [1440, 900],
  ] as const)
    await size(w, h);
  await button('Mở rộng hình').click();
  await expect(page.getByRole('dialog').locator('.cube-net svg')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'IDLE',
  );
  await page.keyboard.press('Escape');
  await button('Chuyển giao diện sáng').click();
  await expect(shell).toHaveAttribute('data-theme', 'light');
  await capture('light');
  await button('Chuyển giao diện tối').click();
  await button('Cài đặt').click();
  await capture('settings');
  await page.keyboard.press('Escape');
  await page.getByTestId('timer-surface').focus();
  await page.keyboard.down('Space');
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'READY',
  );
  await capture('ready');
  await page.keyboard.up('Space');
  await capture('running');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('solve-count')).toHaveText('1');
  await capture('stopped');
  await page.keyboard.press('f');
  await expect(shell).toHaveClass(/focused/);
  await capture('focus');
  await page.keyboard.press('Escape');
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('m');
    const dialog = page.getByRole('dialog');
    await dialog
      .getByLabel('Thời gian')
      .fill((14 + ((i * 7) % 5) - i * 0.21).toFixed(2));
    await dialog.getByText('Lưu lượt giải').click();
    await expect(page.getByTestId('solve-count')).toHaveText(String(i + 2));
  }
  await capture('populated');
  await button('Lịch sử').click();
  await capture('history');
  await button('Thống kê').click();
  await expect(page.locator('.plot canvas')).toHaveCount(3);
  await expect(page.locator('.dashboard table')).toBeVisible();
  await capture('statistics', true);
  await page.setViewportSize({ width: 390, height: 844 });
  await capture('mobile-statistics');
  await page.locator('.plot').first().scrollIntoViewIfNeeded();
  await capture('mobile-charts');
  await page.evaluate(() => scrollTo(0, 0));
  await button('Lịch sử').click();
  await capture('mobile-history');
});
