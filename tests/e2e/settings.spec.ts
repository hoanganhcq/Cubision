import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const stage = (page: Page) => page.locator('.timer-stage');
const value = (page: Page) => page.getByTestId('timer-value');
const shell = (page: Page) => page.locator('.app-shell');
const count = (page: Page) => page.getByTestId('solve-count');
async function start(page: Page) {
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await page.keyboard.up('Space');
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
});

test('persist settings, preserve manual focus through auto focus and reset without losing results', async ({
  page,
  isMobile,
}) => {
  const dialog = page.getByRole('dialog');
  if (isMobile) await button(page, 'Cài đặt').tap();
  else await page.keyboard.press('s');
  await dialog.getByLabel('Giao diện').selectOption('light');
  await dialog.getByLabel('Ngôn ngữ').selectOption('en');
  await dialog.getByLabel('Thông báo PB').uncheck();
  await dialog.getByLabel('Hiện hướng dẫn').uncheck();
  await dialog.getByRole('button', { name: 'Timer' }).click();
  await dialog.getByLabel('Thời gian giữ').selectOption({ label: '150 ms' });
  await dialog.getByLabel('Độ chính xác').selectOption({ label: '0.001s' });
  await dialog.getByLabel('Khi đang giải').selectOption('hidden');
  await dialog.getByLabel('Tự động tập trung').check();
  await dialog.getByRole('button', { name: 'Thống kê' }).click();
  await dialog.getByLabel('Ao5', { exact: true }).uncheck();
  await dialog.getByLabel('Mo3').check();
  await button(page, 'Lưu').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(shell(page)).toHaveAttribute('data-theme', 'light');
  await expect(page.getByTestId('timer-surface')).toBeFocused();
  await expect(page.locator('.timer-guide')).toBeEmpty();
  await expect(page.locator('.metric span')).toHaveText([
    'Mo3',
    'Ao12',
    'Ao100',
  ]);
  await expect(value(page)).toHaveText('0.000');
  await start(page);
  await expect(shell(page)).toHaveClass(/auto/);
  await expect(page.locator('.timer-state')).toHaveText('Solving');
  await expect(page.locator('.timer-state')).toBeVisible();
  await expect(page.locator('.scramble-panel')).not.toBeVisible();
  await expect(value(page)).toHaveText('—');
  await page.keyboard.press('f');
  await expect(shell(page)).not.toHaveClass(/focused/);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
  await expect(shell(page)).not.toHaveClass(/auto/);
  await expect(page.locator('.pb-toast')).toHaveCount(0);
  const raw = Number(await value(page).innerText());
  await button(page, '+2').click();
  await expect(button(page, '+2')).toHaveAttribute('aria-pressed', 'true');
  await expect(value(page)).toHaveText((raw + 2).toFixed(3));
  if (isMobile) await button(page, 'Focus Mode').tap();
  else await page.keyboard.press('f');
  await expect(shell(page)).toHaveClass(/focused/);
  await expect(page.locator('.history-panel')).not.toBeVisible();
  await expect(page.getByTestId('scramble')).toBeVisible();
  await start(page);
  await expect(shell(page)).toHaveClass(/auto/);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('2');
  await expect(shell(page)).toHaveClass(/focused/);
  await expect(shell(page)).not.toHaveClass(/auto/);
  await page.keyboard.press('Escape');
  await expect(shell(page)).not.toHaveClass(/focused/);
  await page.reload();
  await expect(count(page)).toHaveText('2');
  await expect(shell(page)).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.history-panel sup')).toHaveText('+2');
  await page.keyboard.press('s');
  await dialog.getByRole('button', { name: 'Timer' }).click();
  await expect(
    dialog.getByLabel('Hold duration').locator('option:checked'),
  ).toHaveText('150 ms');
  await expect(dialog.getByLabel('Auto Focus')).toBeChecked();
  await button(page, 'Reset settings').click();
  await button(page, 'Reset').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(shell(page)).toHaveAttribute('data-theme', 'dark');
  await expect(count(page)).toHaveText('2');
  await expect(value(page)).toHaveText('0.00');
});

test('shortcut guards, inspection preferences and quick edit, undo', async ({
  page,
}) => {
  const dialog = page.getByRole('dialog');
  const scramble = page.getByTestId('scramble');
  const first = await scramble.innerText();
  await page.keyboard.press('m');
  await dialog.getByLabel('Ghi chú').pressSequentially('f n s ?');
  await expect(dialog.getByLabel('Ghi chú')).toHaveValue('f n s ?');
  await expect(scramble).toHaveText(first);
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  await expect(scramble).not.toHaveText(first);
  await page.keyboard.press('f');
  await page.keyboard.press('?');
  await expect(dialog.locator('kbd')).toHaveCount(7);
  await page.keyboard.press('Escape');
  await expect(shell(page)).toHaveClass(/focused/);
  await page.keyboard.press('Escape');
  await button(page, 'Cài đặt').click();
  await dialog.getByRole('button', { name: 'Timer' }).click();
  await dialog.getByLabel('Thời gian giữ').selectOption({ label: '0 ms' });
  await dialog.getByRole('button', { name: 'Inspection' }).click();
  await dialog.getByLabel('Inspection', { exact: true }).check();
  await dialog.getByLabel('Âm báo').check();
  await dialog.getByLabel('Đếm ngược').uncheck();
  await dialog.getByLabel('Cảnh báo màu').uncheck();
  await button(page, 'Lưu').click();
  await expect(page.getByTestId('timer-surface')).toBeFocused();
  await expect(page.getByLabel('Inspection 15s')).toBeChecked();
  await page.keyboard.press('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
  await expect(value(page)).toHaveText('—');
  await page.keyboard.press('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
  await expect(page.locator('.pb-toast')).toBeVisible();
  await button(page, 'DNF').click();
  await expect(value(page)).toHaveText('DNF');
  await button(page, 'Ghi chú').click();
  await expect(dialog.locator('textarea')).toBeFocused();
  await dialog.locator('textarea').fill('test edit');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await button(page, 'Chi tiết lượt giải').click();
  await expect(dialog.locator('textarea')).toHaveValue('test edit');
  await expect(
    dialog.getByRole('button', { name: 'Lưu', exact: true }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');
  await button(page, 'Xóa lượt giải').click();
  await expect(count(page)).toHaveText('0');
  await expect(value(page)).toHaveText('0.00');
  await button(page, 'Hoàn tác').click();
  await expect(count(page)).toHaveText('1');
  await expect(page.locator('.solve-time')).toHaveText('DNF');
});
test('stable decimal at ten seconds, uncut minutes and hours at maximum scale', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 800 });
  await page.keyboard.press('s');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Timer' }).click();
  await dialog.getByRole('slider').press('End');
  await dialog.getByLabel('Độ chính xác').selectOption({ label: '0.001s' });
  await button(page, 'Lưu').click();
  await expect(page.getByTestId('timer-surface')).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:02Z'));
  await page.keyboard.down('Space');
  await page.clock.runFor(350);
  await page.keyboard.up('Space');
  async function measure(ms: number, expected: RegExp) {
    await page.clock.fastForward(ms);
    await expect(value(page)).toHaveText(expected);
    return value(page).evaluate((node) => {
      const range = document.createRange();
      const text = node.firstChild!;
      const dot = text.textContent!.indexOf('.');
      range.setStart(text, dot);
      range.setEnd(text, dot + 1);
      const container = (
        node.closest('.timer-surface') ?? node.parentElement!
      ).getBoundingClientRect();
      const rect = node.getBoundingClientRect();
      return {
        x: range.getBoundingClientRect().x,
        inside:
          rect.left >= container.left - 1 && rect.right <= container.right + 1,
      };
    });
  }
  const before = await measure(9999, /^9\.99/);
  const after = await measure(32, /^10\.0/);
  expect(Math.abs(before.x - after.x)).toBeLessThan(2);
  expect(after.inside).toBe(true);
  expect((await measure(56000, /^1:06/)).inside).toBe(true);
  expect((await measure(3600000, /^1:01:06/)).inside).toBe(true);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
});

test('custom scramble and timer colors preview, persist across reload, preserve state colors, and reset', async ({
  page,
}) => {
  const dialog = page.getByRole('dialog');
  const scramble = page.getByTestId('scramble');
  const timerValue = value(page);
  const defaultScrambleColor = await scramble.evaluate(
    (node) => getComputedStyle(node).color,
  );
  const defaultTimerColor = await timerValue.evaluate(
    (node) => getComputedStyle(node).color,
  );

  await page.keyboard.press('s');
  await dialog.getByRole('button', { name: 'Timer' }).click();

  const timerColorInput = dialog.getByLabel('Màu đồng hồ');
  const timerHexInput = dialog.getByLabel('Mã màu hex');
  const timerReset = dialog.getByRole('button', {
    name: 'Mặc định',
    exact: true,
  });
  const timerPreview = dialog.getByLabel('Xem trước đồng hồ').locator('p');

  await expect(timerReset).toBeDisabled();
  await timerColorInput.fill('#a3e635');
  await expect(timerHexInput).toHaveValue('#a3e635');
  await expect(timerPreview).toHaveCSS('color', 'rgb(163, 230, 53)');
  await expect(timerReset).toBeEnabled();

  await dialog.getByRole('button', { name: 'Scramble' }).click();

  const colorInput = dialog.getByLabel('Màu scramble');
  const hexInput = dialog.getByLabel('Mã màu hex');
  const resetColor = dialog.getByRole('button', {
    name: 'Mặc định',
    exact: true,
  });
  const preview = dialog.getByLabel('Xem trước scramble').locator('p');

  await expect(resetColor).toBeDisabled();
  await colorInput.fill('#ff55aa');
  await expect(hexInput).toHaveValue('#ff55aa');
  await expect(preview).toHaveCSS('color', 'rgb(255, 85, 170)');
  await expect(resetColor).toBeEnabled();

  await hexInput.fill('#38BDF8');
  await expect(colorInput).toHaveValue('#38bdf8');
  await expect(preview).toHaveCSS('color', 'rgb(56, 189, 248)');

  await button(page, 'Lưu').click();
  await expect(scramble).toHaveCSS('color', 'rgb(56, 189, 248)');
  await expect(timerValue).toHaveCSS('color', 'rgb(163, 230, 53)');

  // While running, timer digits use custom color; READY still overrides with green.
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await expect(timerValue).not.toHaveCSS('color', 'rgb(163, 230, 53)');
  await page.keyboard.up('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await expect(timerValue).toHaveCSS('color', 'rgb(163, 230, 53)');
  await page.keyboard.press('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'STOPPED');
  await expect(timerValue).toHaveCSS('color', 'rgb(163, 230, 53)');

  await page.reload();
  await expect(page.getByTestId('timer-surface')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
  await expect(page.getByTestId('scramble')).toHaveCSS(
    'color',
    'rgb(56, 189, 248)',
  );
  await expect(value(page)).toHaveCSS('color', 'rgb(163, 230, 53)');

  await page.keyboard.press('s');
  await dialog.getByRole('button', { name: 'Timer' }).click();
  await expect(timerColorInput).toHaveValue('#a3e635');
  await timerReset.click();
  await expect(timerReset).toBeDisabled();

  await dialog.getByRole('button', { name: 'Scramble' }).click();
  await expect(colorInput).toHaveValue('#38bdf8');
  await expect(hexInput).toHaveValue('#38bdf8');
  await resetColor.click();
  await expect(resetColor).toBeDisabled();
  await expect(hexInput).toHaveValue('');
  await button(page, 'Lưu').click();
  await expect(page.getByTestId('scramble')).toHaveCSS(
    'color',
    defaultScrambleColor,
  );
  await expect(value(page)).toHaveCSS('color', defaultTimerColor);
});

test('panel transparency customizes container panels across Timer, History, and Statistics, persists, and resets', async ({
  page,
  isMobile,
}) => {
  const alphaOf = (locator: ReturnType<Page['locator']>) =>
    locator.evaluate((node) => {
      const bg = getComputedStyle(node).backgroundColor.trim();
      if (bg === 'transparent') return 0;
      const slash = bg.match(/\/\s*([0-9.]+)(%?)\s*\)$/);
      if (slash) {
        const v = Number(slash[1]);
        return slash[2] === '%' ? v / 100 : v;
      }
      const rgba = bg.match(/^rgba\(([^)]+)\)$/);
      if (rgba) {
        const parts = rgba[1]!.split(',').map((s) => s.trim());
        return parts.length >= 4 ? Number(parts[3]) : 1;
      }
      return 1;
    });

  const dialog = page.getByRole('dialog');
  await button(page, 'Cài đặt').click();
  await dialog.getByRole('button', { name: 'Hiển thị', exact: true }).click();

  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 12;
    canvas.height = 12;
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'wallpaper.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  });
  await expect(shell(page)).toHaveAttribute('data-custom-background', '');

  const slider = dialog.getByLabel('Độ trong suốt khung chứa');
  const resetBtn = dialog.getByRole('button', {
    name: 'Mặc định',
    exact: true,
  });
  const previewCard = dialog
    .getByLabel('Xem trước độ trong suốt')
    .locator('.panel-transparency-card')
    .first();

  await expect(resetBtn).toBeDisabled();
  await slider.fill('100');
  await expect(resetBtn).toBeEnabled();
  await expect.poll(() => alphaOf(previewCard)).toBe(0);
  // Modal dialog itself remains opaque even at 100% panel transparency.
  await expect.poll(() => alphaOf(dialog)).toBe(1);

  await slider.fill('75');
  await expect.poll(() => alphaOf(previewCard)).toBeCloseTo(0.25, 2);
  await button(page, 'Lưu').click();

  await expect(shell(page)).toHaveAttribute('data-panel-transparency', '');
  await expect
    .poll(() => alphaOf(page.locator('.scramble-panel')))
    .toBeCloseTo(0.25, 2);
  if (!isMobile) {
    await expect
      .poll(() => alphaOf(page.locator('.workspace .history-panel')))
      .toBeCloseTo(0.25, 2);
    await expect
      .poll(() => alphaOf(page.locator('.workspace .preview-panel')))
      .toBeCloseTo(0.25, 2);
    await expect
      .poll(() => alphaOf(page.locator('.workspace .pb-panel')))
      .toBeCloseTo(0.25, 2);
  }

  await button(page, 'Lịch sử').click();
  await expect
    .poll(() => alphaOf(page.locator('.page .history-panel')))
    .toBeCloseTo(0.25, 2);

  await button(page, 'Thống kê').click();
  await expect(page.locator('.dashboard .records-panel')).toBeVisible();
  await expect
    .poll(() => alphaOf(page.locator('.dashboard .overview')))
    .toBeCloseTo(0.25, 2);
  await expect
    .poll(() => alphaOf(page.locator('.dashboard .records-panel')))
    .toBeCloseTo(0.25, 2);
  await expect
    .poll(() => alphaOf(page.locator('.dashboard .chart-card').first()))
    .toBeCloseTo(0.25, 2);

  await page.reload();
  await button(page, 'Thống kê').click();
  await expect(page.locator('.dashboard .records-panel')).toBeVisible();
  await expect
    .poll(() => alphaOf(page.locator('.dashboard .records-panel')))
    .toBeCloseTo(0.25, 2);

  await button(page, 'Timer').click();
  await button(page, 'Cài đặt').click();
  await dialog.getByRole('button', { name: 'Hiển thị', exact: true }).click();
  await expect(slider).toHaveValue('75');
  await resetBtn.click();
  await expect(resetBtn).toBeDisabled();
  await button(page, 'Lưu').click();

  await expect(shell(page)).not.toHaveAttribute('data-panel-transparency');
  await expect
    .poll(() => alphaOf(page.locator('.scramble-panel')))
    .toBeCloseTo(0.48, 2);
});
