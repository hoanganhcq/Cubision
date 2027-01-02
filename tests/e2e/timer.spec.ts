import { selectSession } from './backup-helpers';
import { expect, test, type Page } from '@playwright/test';
import { appReady } from './backup-helpers';

const stage = (page: Page) => page.locator('.timer-stage');
const surface = (page: Page) => page.getByTestId('timer-surface');
const count = (page: Page) => page.getByTestId('solve-count');

async function keyboardStart(page: Page): Promise<void> {
  await expect(surface(page)).toHaveAttribute('aria-disabled', 'false');
  await surface(page).focus();
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'HOLDING');
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await page.keyboard.up('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('scramble')).toBeVisible();
  await appReady(page);
});

test('keyboard: real history, stable stop, repeats, consecutive solves', async ({
  page,
}) => {
  await expect(count(page)).toHaveText('0');
  await expect(page.getByTestId('timer-value')).toHaveText('0.00');
  await keyboardStart(page);
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'STOPPED');
  await page.keyboard.down('Space'); // repeat while physically held
  await page.keyboard.up('Space');
  await expect(count(page)).toHaveText('1');
  const first = await page.getByTestId('timer-value').innerText();
  await expect(page.getByTestId('solve-row')).toContainText(first);
  await keyboardStart(page);
  await page.keyboard.press('KeyA');
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('2');
  await expect(page.getByTestId('solve-row')).toHaveCount(2);
});

test('another tab observes committed solves without interrupting a running timer', async ({
  page,
  context,
  isMobile,
}) => {
  const peer = await context.newPage();
  await peer.goto('/');
  await keyboardStart(peer);
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
  await expect(stage(peer)).toHaveAttribute('data-state', 'RUNNING');
  await peer.keyboard.press('Space');
  await expect(count(peer)).toHaveText('2');
  await expect(count(page)).toHaveText('2');
  if (isMobile) {
    await peer.getByRole('button', { name: 'Lịch sử', exact: true }).click();
    await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  }
  await peer.locator('.solve-time').first().click();
  const dialog = peer.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'DNF' }).click();
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('.solve-time').first()).toHaveText('DNF');
  await peer.locator('.solve-time').first().click();
  await dialog.getByText('Xóa lượt giải').click();
  await expect(count(page)).toHaveText('1');
  await peer.getByText('Hoàn tác').click();
  await expect(count(page)).toHaveText('2');
  if (isMobile) {
    await peer.getByRole('button', { name: 'Timer', exact: true }).click();
    await page.getByRole('button', { name: 'Timer', exact: true }).click();
  }
  // The originating session can disappear while this tab is still timing.
  const manage = () =>
    peer.getByText('Quản lý phiên', { exact: true }).first().click();
  const selector = page.getByRole('combobox', { name: 'Session', exact: true });
  const originalId = (await selector.getAttribute('data-value')) ?? '';
  await manage();
  await dialog
    .getByRole('button', { name: /^Đổi tên:/ })
    .first()
    .click();
  await dialog.locator('input').fill('MVP sync');
  await dialog.getByRole('button', { name: 'Lưu tên' }).click();
  await expect(selector).toContainText('MVP sync');
  await manage();
  await dialog.getByRole('button', { name: 'Lưu trữ: MVP sync' }).click();
  await expect(selector).not.toHaveAttribute('data-value', originalId);
  await manage();
  await dialog.getByRole('button', { name: 'Khôi phục: MVP sync' }).click();
  await selector.click();
  await expect(
    page.getByRole('option', { name: 'MVP sync (2)', exact: true }),
  ).toBeVisible();
  await selector.press('Escape');
  await selectSession(page, originalId);
  await expect(
    peer.getByRole('combobox', { name: 'Session', exact: true }),
  ).toHaveAttribute('data-value', originalId);
  await keyboardStart(page);
  await peer.getByText('Quản lý phiên', { exact: true }).first().click();
  await dialog.getByRole('button', { name: 'Xóa: MVP sync' }).click();
  await dialog.getByText('Xóa vĩnh viễn', { exact: true }).click();
  await expect(count(peer)).toHaveText('0');
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await page.keyboard.press('Space');
  await page
    .getByRole('button', { name: 'Lưu lượt đang giữ vào phiên hiện hành' })
    .click();
  await expect(count(page)).toHaveText('1');
  await expect(count(peer)).toHaveText('1');
});

test('Space is not intercepted on a UI control or editable field', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Chuyển giao diện sáng' }).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.app-shell')).toHaveAttribute(
    'data-theme',
    'light',
  );
  await expect(stage(page)).toHaveAttribute('data-state', 'IDLE');
  // A real input fixture verifies the adapter contract before forms ship.
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.setAttribute('aria-label', 'Editable fixture');
    document.body.append(input);
    input.focus();
  });
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('textbox', { name: 'Editable fixture' }),
  ).toHaveValue(' ');
  await expect(stage(page)).toHaveAttribute('data-state', 'IDLE');
});

test('focus interruption keeps clock running and waits for an explicit decision', async ({
  page,
  isMobile,
}) => {
  await keyboardStart(page);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('review-panel')).toBeVisible();
  await expect(count(page)).toHaveText('0');
  await page.getByRole('button', { name: 'Giữ kết quả' }).click();
  await expect(count(page)).toHaveText('1');
  if (isMobile)
    await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  await expect(
    page.getByLabel('Lượt bị gián đoạn', { exact: true }),
  ).toBeVisible();
  if (isMobile)
    await page.getByRole('button', { name: 'Timer', exact: true }).click();
  await expect(page.getByTestId('review-panel')).toHaveCount(0);
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('2');
});

test('pointer: primary owner, cancel, ghost click and complete hold/release/stop', async ({
  page,
}) => {
  const box = await surface(page).boundingBox();
  if (!box) throw new Error('Timer surface not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await surface(page).dispatchEvent('pointercancel', {
    pointerId: 1,
    isPrimary: true,
  });
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute('data-state', 'IDLE');
  await surface(page).dispatchEvent('click');
  await expect(stage(page)).toHaveAttribute('data-state', 'IDLE');
  await page.mouse.down();
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(count(page)).toHaveText('1');
});

test('native touch hold/release and secondary finger do not double-save', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(!isMobile, 'Touch-only flow on mobile Chromium');
  const box = await surface(page).boundingBox();
  if (!box) throw new Error('Timer surface not visible');
  const cdp = await context.newCDPSession(page);
  const first = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  const second = { x: first.x + 40, y: first.y, id: 2 };
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [first],
  });
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchCancel',
    touchPoints: [],
  });
  await expect(stage(page)).toHaveAttribute('data-state', 'IDLE');
  await expect(count(page)).toHaveText('0');
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [first],
  });
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [first, second],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    // CDP touchEnd releases the whole gesture; touchMove with the remaining
    // active point synthesizes only the secondary finger's release.
    type: 'touchMove',
    touchPoints: [first],
  });
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [first],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect(count(page)).toHaveText('1');
  await cdp.detach();
});

test('responsive 320px, light theme and honest empty states', async ({
  page,
}, testInfo) => {
  await page.screenshot({
    path: testInfo.outputPath('dark.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 320, height: 780 });
  await expect(surface(page)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight <= window.innerHeight,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Xem trước cube' }).click();
  await expect(page.getByRole('dialog').locator('.cube-net svg')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Cài đặt' })).toBeEnabled();
  await page.getByRole('button', { name: 'Chuyển giao diện sáng' }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute(
    'data-theme',
    'light',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator('.app-shell')).toHaveCSS(
    'background-color',
    'rgb(248, 250, 252)',
  );
  await expect(page.locator('.app-shell')).toHaveCSS(
    'color',
    'rgb(23, 32, 52)',
  );
  await page.screenshot({
    path: testInfo.outputPath('light-320.png'),
    fullPage: true,
  });
});
async function inspect(page: Page) {
  await page.getByLabel('Inspection 15s').check();
  await expect(surface(page)).toHaveAttribute('aria-disabled', 'false');
  await surface(page).focus();
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
  await page.keyboard.up('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
}
test('333 preview, inspection warnings, frozen scramble and manual penalty', async ({
  page,
  isMobile,
}) => {
  const alg = page.getByTestId('scramble');
  const original = await alg.innerText();
  const stickers = page.locator('.cube-net svg use');
  await expect(stickers).toHaveCount(54);
  const colors = () =>
    stickers.evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).fill));
  const before = await colors();
  expect(new Set(before).size).toBe(6);
  await page.clock.install();
  await inspect(page);
  await expect(page.getByLabel('Scramble tiếp theo')).toBeDisabled();
  await page.clock.fastForward(8100);
  await expect(stage(page)).toHaveAttribute('data-warning', '8');
  await page.clock.fastForward(4100);
  await expect(stage(page)).toHaveAttribute('data-warning', '12');
  await page.keyboard.down('Space');
  await page.clock.fastForward(3000);
  await expect(page.getByTestId('timer-value')).toHaveText('+2');
  await page.keyboard.up('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'RUNNING');
  await expect(alg).toHaveText(original);
  await page.keyboard.press('Space');
  const row = page.getByTestId('solve-row');
  await expect(row).toContainText('+2');
  await expect(alg).toBeVisible();
  await expect(alg).not.toHaveText(original);
  await expect.poll(colors).not.toEqual(before);
  if (isMobile)
    await page
      .getByRole('button', { name: 'Chi tiết lượt giải', exact: true })
      .click();
  else await row.getByRole('button').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(original);
  await expect(dialog).toContainText(/Gốc\s+\d/);
  await expect(
    dialog.locator('.detail-cube-thumb .cube-net svg'),
  ).toBeVisible();
  await dialog.getByRole('radio', { name: 'DNF' }).click();
  await expect(dialog.locator('.detail-hero-time')).toHaveText('DNF');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByTestId('timer-value')).toHaveText('DNF');
  await expect(page.locator('.pb-value')).toContainText('—');
  await page.getByLabel('Scramble trước').click();
  await expect(alg).toHaveText(original);
  await expect.poll(colors).toEqual(before);
});
test('cancel keeps scramble; blocked clipboard does not break timer', async ({
  page,
}) => {
  const original = await page.getByTestId('scramble').innerText();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  );
  await page.getByLabel('Sao chép scramble').click();
  await expect(page.getByText(/Không thể sao chép/)).toBeVisible();
  await inspect(page);
  await page.getByText('Hủy inspection').click();
  await inspect(page);
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'READY');
  await page.keyboard.press('Escape');
  await page.keyboard.up('Space');
  await expect(stage(page)).toHaveAttribute('data-state', 'IDLE');
  await expect(count(page)).toHaveText('0');
  await expect(page.getByTestId('scramble')).toHaveText(original);
});
test('inspection audio opt-in: two cues and no autosave at DNF', async ({
  page,
}) => {
  await page.evaluate(() => {
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const tone = create.call(this);
      const start = tone.start.bind(tone);
      tone.start = (time) => {
        document.body.dataset.cues =
          (document.body.dataset.cues ?? '') + tone.frequency.value + ',';
        start(time);
      };
      return tone;
    };
  });
  await page.getByLabel('Inspection 15s').check();
  await page.getByLabel('Âm báo').check();
  await page.clock.install();
  await inspect(page);
  await page.clock.fastForward(8050);
  await expect(page.locator('body')).toHaveAttribute('data-cues', '660,');
  await page.clock.fastForward(4100);
  await expect(page.locator('body')).toHaveAttribute('data-cues', '660,990,');
  await page.clock.fastForward(5100);
  await expect(page.getByTestId('timer-value')).toHaveText('DNF');
  await expect(count(page)).toHaveText('0');
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('solve-row')).toContainText('DNF');
  await expect(page.locator('body')).toHaveAttribute('data-cues', '660,990,');
});
test('native touch: cancel second hold, resume inspection and stop', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(!isMobile, 'Touch-only flow on mobile Chromium');
  await page.getByLabel('Inspection 15s').check();
  const box = await surface(page).boundingBox();
  if (!box) throw Error('Missing surface');
  const cdp = await context.newCDPSession(page);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  async function touch(type: 'touchStart' | 'touchCancel' | 'touchEnd') {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchStart' ? [point] : [],
    });
  }
  await touch('touchStart');
  await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
  await touch('touchEnd');
  for (const state of ['INSPECTING', 'RUNNING']) {
    await touch('touchStart');
    await expect(stage(page)).toHaveAttribute('data-state', 'READY');
    const cancel = state === 'INSPECTING';
    await touch(cancel ? 'touchCancel' : 'touchEnd');
    await expect(stage(page)).toHaveAttribute('data-state', state);
  }
  await touch('touchStart');
  await touch('touchEnd');
  await expect(count(page)).toHaveText('1');
  await page
    .getByRole('button', { name: 'Chi tiết lượt giải', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText('Cảm ứng');
  await cdp.detach();
});
test('copy current algorithm and advance after replaying a previous scramble', async ({
  page,
  context,
  isMobile,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const alg = page.getByTestId('scramble');
  const original = await alg.innerText();
  await page.getByLabel('Sao chép scramble').click();
  await expect(page.getByText('Đã sao chép')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    original,
  );
  await page.getByLabel('Scramble tiếp theo').click();
  await expect(alg).toBeVisible();
  await expect(alg).not.toHaveText(original);
  const second = await alg.innerText();
  await page.getByLabel('Scramble trước').click();
  await expect(alg).toHaveText(original);
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(alg).toBeVisible();
  await expect(alg).not.toHaveText(second);
  if (isMobile)
    await page
      .getByRole('button', { name: 'Chi tiết lượt giải', exact: true })
      .click();
  else await page.locator('.solve-time').click();
  await expect(page.getByRole('dialog')).toContainText(original);
});
test('switch from session manager, inspect on mouse down, preserve session and scramble', async ({
  page,
  isMobile,
}) => {
  const selector = page.getByRole('combobox', { name: 'Session', exact: true });
  const manage = page.getByRole('button', { name: 'Quản lý phiên' });
  const dialog = page.getByRole('dialog');
  await expect(manage).toBeEnabled();
  const first = (await selector.getAttribute('data-value')) ?? '';
  await manage.click();
  await dialog.getByLabel('Tên phiên mới').fill('Speed');
  await dialog.getByRole('button', { name: 'Tạo phiên' }).click();
  await expect(selector).not.toHaveAttribute('data-value', first);
  await page.getByLabel('Inspection 15s').check();
  await expect(surface(page)).toHaveAttribute('aria-disabled', 'false');
  const original = await page.getByTestId('scramble').innerText();
  await surface(page).hover();
  await page.mouse.down();
  await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
  await expect(manage).toBeDisabled();
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute('data-state', 'INSPECTING');
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
  await manage.click();
  await expect(
    dialog.getByRole('button', { name: 'Đang dùng: Speed' }),
  ).toHaveAttribute('aria-current', 'true');
  await page.screenshot({
    path:
      'visual-results/sessions-' + (isMobile ? 'mobile' : 'desktop') + '.png',
    animations: 'disabled',
    scale: 'css',
  });
  const pick = dialog.getByRole('button', { name: /Chuyển phiên: Luyện tập/ });
  if (isMobile) await pick.tap();
  else await pick.click();
  await expect(dialog).not.toBeVisible();
  await expect(selector).toHaveAttribute('data-value', first);
  await expect(count(page)).toHaveText('0');
  await expect(surface(page)).toBeFocused();
  await page.reload();
  await expect(selector).toHaveAttribute('data-value', first);
  await manage.click();
  await dialog
    .getByRole('button', { name: 'Chuyển phiên: Speed' })
    .press('Enter');
  await expect(count(page)).toHaveText('1');
  if (isMobile) await page.locator('.mobile-latest').click();
  else await page.locator('.solve-time').click();
  await expect(dialog).toContainText(original);
});
test('persist, switch sessions, edit, undo, manual and settings', async ({
  page,
  isMobile,
}) => {
  const selector = page.getByRole('combobox', { name: 'Session', exact: true });
  const first = (await selector.getAttribute('data-value')) ?? '';
  await keyboardStart(page);
  await expect(page.locator('.session-select [role=combobox]')).toBeDisabled();
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
  await page.reload();
  await expect(count(page)).toHaveText('1');
  await page.getByText('Quản lý phiên', { exact: true }).first().click();
  await page.getByLabel('Tên phiên mới').fill('Speed');
  await page.getByRole('button', { name: 'Tạo phiên' }).click();
  await expect(count(page)).toHaveText('0');
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('1');
  const second = (await selector.getAttribute('data-value')) ?? '';
  expect(second).not.toBe(first);
  await page.reload();
  await expect(selector).toHaveAttribute('data-value', second);
  await selectSession(page, first);
  await expect(page.locator('.history-panel')).toContainText('Luyện tập');
  const openLatest = () =>
    isMobile
      ? page.locator('.mobile-latest').click()
      : page.locator('.solve-time').click();
  await openLatest();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Ghi chú').fill('test note');
  await dialog.getByRole('radio', { name: 'DNF' }).click();
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(
    isMobile
      ? page.locator('.mobile-latest .latest-val')
      : page.locator('.solve-time'),
  ).toHaveText('DNF');
  await page.reload();
  await openLatest();
  await expect(dialog.getByLabel('Ghi chú')).toHaveValue('test note');
  await dialog.getByText('Xóa lượt giải').click();
  await expect(count(page)).toHaveText('0');
  await page.getByText('Hoàn tác').click();
  await expect(count(page)).toHaveText('1');
  await page.getByRole('button', { name: /Nhập thủ công/ }).click();
  await dialog.getByLabel('Thời gian').fill('1:23.456');
  await dialog.getByRole('combobox').selectOption('PLUS2');
  await dialog.getByText('Lưu lượt giải').click();
  await expect(
    isMobile
      ? page.locator('.mobile-latest .latest-val')
      : page.locator('.solve-time').first(),
  ).toContainText('1:25.45');
  await page.getByLabel('Inspection 15s').check();
  await page.getByLabel('Âm báo').check();
  await page.getByLabel('Chuyển giao diện sáng').click();
  await expect(page.locator('.app-shell')).toHaveAttribute(
    'data-theme',
    'light',
  );
  await page.reload();
  await expect(page.getByLabel('Inspection 15s')).toBeChecked();
  await expect(page.getByLabel('Âm báo')).toBeChecked();
  await expect(count(page)).toHaveText('2');
  await selectSession(page, second);
  await expect(count(page)).toHaveText('1');
  await expect(page.locator('.solve-time')).not.toHaveText('DNF');
});
test('quota error keeps the draft and retry commits exactly once', async ({
  page,
}) => {
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'solves') {
        IDBObjectStore.prototype.put = original;
        throw new DOMException('full', 'QuotaExceededError');
      }
      return original.call(this, value, key);
    };
  });
  await keyboardStart(page);
  await page.keyboard.press('Space');
  await expect(page.getByRole('alert')).toContainText('dung lượng');
  await expect(count(page)).toHaveText('0');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(count(page)).toHaveText('1');
  await page.reload();
  await expect(count(page)).toHaveText('1');
});
test('storage unavailable blocks start without inventing a saved result', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', { value: undefined }),
  );
  await page.reload();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(surface(page)).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Space');
  await expect(count(page)).toHaveText('0');
});
test('session dropdown uses custom cursor and hex ripple stays at the click', async ({
  page,
  isMobile,
}) => {
  const picker = page.getByRole('combobox', { name: 'Session', exact: true });
  await picker.hover();
  if (!isMobile) await expect(picker).toHaveCSS('cursor', 'none');
  await picker.click();
  await expect(
    page.getByRole('listbox', { name: 'Session', exact: true }),
  ).toBeVisible();
  const selected = page.getByRole('option', { selected: true });
  await selected.hover();
  if (!isMobile) await expect(selected).toHaveCSS('cursor', 'none');
  await selected.click();
  await expect(picker).toHaveAttribute('aria-expanded', 'false');
  if (isMobile) return;
  await picker.hover();
  await page.mouse.down();
  const origin = await page
    .locator('.cursor-ripple')
    .evaluate((el) => el.style.transform);
  await page.mouse.up();
  await page.mouse.move(20, 100);
  await expect(page.locator('.cursor-ripple')).toHaveCSS(
    'visibility',
    'visible',
  );
  expect(
    await page.locator('.cursor-ripple').evaluate((el) => el.style.transform),
  ).toBe(origin);
  await expect(page.locator('.energy-wave polygon')).toHaveCount(2);
  await expect(page.locator('.energy-particle')).toHaveCount(6);
  await expect(page.locator('.cursor-ripple')).toHaveCSS(
    'visibility',
    'hidden',
  );
  await expect
    .poll(() =>
      page
        .locator('.cursor-ripple')
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await picker.click();
  await expect(page.locator('.cursor-ripple')).toHaveCSS(
    'visibility',
    'hidden',
  );
});

test('history custom filters preserve cursor and support keyboard dismissal', async ({
  page,
  isMobile,
}) => {
  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  const filter = page.getByRole('combobox', { name: 'Lọc phạt', exact: true });
  await filter.hover();
  if (!isMobile) {
    await expect(page.locator('html')).toHaveAttribute(
      'data-cubision-cursor',
      'custom',
    );
    await expect(filter).toHaveCSS('cursor', 'none');
  }
  await filter.click();
  const option = page.getByRole('option', { name: 'DNF', exact: true });
  await expect(option).toBeVisible();
  await option.hover();
  if (!isMobile) await expect(option).toHaveCSS('cursor', 'none');
  await option.click();
  await expect(filter).toContainText('DNF');
  await expect(filter).toHaveAttribute('aria-expanded', 'false');
  await filter.press('ArrowDown');
  await filter.press('Home');
  await filter.press('Enter');
  await expect(filter).not.toContainText('DNF');
  await filter.press('Enter');
  await filter.press('Escape');
  await expect(filter).toBeFocused();
  await expect(filter).toHaveAttribute('aria-expanded', 'false');
  await filter.click();
  await page.getByRole('heading', { name: 'Lịch sử', exact: true }).click();
  await expect(filter).toHaveAttribute('aria-expanded', 'false');
});

test('statistics, breakdown, chart filters, history and PB isolation', async ({
  page,
}) => {
  const click = async (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  const session = page.getByRole('combobox', { name: 'Session', exact: true });
  const first = (await session.getAttribute('data-value')) ?? '';
  await click('Quản lý phiên');
  await page.getByLabel('Tên phiên mới').fill('Stats');
  await click('Tạo phiên');
  await expect(session).not.toHaveAttribute('data-value', first);
  const modal = page.getByRole('dialog');
  for (let i = 0; i < 12; i++) {
    await page.getByRole('button', { name: /Nhập thủ công/ }).click();
    await modal.getByLabel('Thời gian').fill(10 + i + '.00');
    await click('Lưu lượt giải');
    await expect(count(page)).toHaveText(String(i + 1));
    if (i === 4) {
      await expect(page.locator('.metrics-panel')).toContainText('12.00');
      await expect(page.locator('.pb-toast')).toContainText('Ao5');
    }
  }
  await expect(page.locator('.metrics-panel')).toContainText('15.50');
  await page.locator('button.metric').filter({ hasText: 'Ao12' }).click();
  await expect(modal.locator('.break-row')).toHaveCount(12);
  await expect(modal).toContainText('(10.00)');
  await modal
    .getByRole('button', { name: 'Đóng', exact: true })
    .first()
    .click();
  await click('Thống kê');
  await expect(page.locator('.plot canvas')).toHaveCount(3);
  await expect(page.locator('.dashboard')).toContainText('Sub-15: 5/12');
  await page.getByLabel('Mốc giây').fill('12');
  await expect(page.locator('.dashboard')).toContainText('Sub-12: 2/12');
  await click('Lịch sử');
  await page.getByRole('combobox', { name: 'Nguồn', exact: true }).click();
  await page.getByRole('option', { name: 'MANUAL', exact: true }).click();
  await page.getByRole('combobox', { name: 'Sắp xếp', exact: true }).click();
  await page.getByRole('option', { name: 'Nhanh nhất', exact: true }).click();
  await page.locator('.solve-time').first().click();
  await modal.getByRole('radio', { name: 'DNF' }).click();
  await modal.getByRole('button', { name: 'Lưu', exact: true }).click();
  await page.getByRole('combobox', { name: 'Lọc phạt', exact: true }).click();
  await page.getByRole('option', { name: 'DNF', exact: true }).click();
  await expect(page.getByTestId('solve-row')).toHaveCount(1);
  await page.locator('.solve-time').click();
  await modal
    .getByRole('button', { name: 'Xóa lượt giải', exact: true })
    .click();
  await click('Hoàn tác');
  await expect(count(page)).toHaveText('12');
  await click('Thống kê');
  await expect(page.locator('.dashboard')).toContainText('DNF: 1');
  await selectSession(page, first);
  await expect(page.locator('.dashboard')).toContainText('Chưa có lượt giải');
  await page.reload();
  await click('Thống kê');
  await expect(page.locator('.dashboard table')).toContainText('11.00');
});
test('history page 2 and search keep original Ao5; chart range keeps PB', async ({
  page,
}) => {
  test.setTimeout(60000);
  const modal = page.getByRole('dialog');
  for (let i = 0; i < 35; i++) {
    await page.getByRole('button', { name: /Nhập thủ công/ }).click();
    await modal.getByLabel('Thời gian').fill(10 + i + '.00');
    if (i === 4) await modal.getByLabel('Ghi chú').fill('fifth');
    await modal.getByText('Lưu lượt giải').click();
  }
  await expect(count(page)).toHaveText('35');
  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  await expect(page.getByTestId('solve-row')).toHaveCount(30);
  await expect(page.locator('.history-footer')).toContainText('1–30 / 35');
  const pageInput = page.getByLabel('Số trang');
  await expect(pageInput).toHaveValue('1');
  await pageInput.fill('2');
  await pageInput.press('Enter');
  await expect(page.getByTestId('solve-row')).toHaveCount(5);
  await page.getByText('Mới hơn').click();
  await expect(pageInput).toHaveValue('1');
  await page.getByText('Cũ hơn').click();
  await expect(page.getByTestId('solve-row')).toHaveCount(5);
  await page.getByRole('radio', { name: '50', exact: true }).click();
  await expect(page.getByTestId('solve-row')).toHaveCount(35);
  await page.getByLabel('Từ (giây)').fill('12');
  await page.getByLabel('Đến (giây)').fill('15');
  await expect(page.getByTestId('solve-row')).toHaveCount(4);
  await expect(page.getByLabel('Tóm tắt kết quả lọc')).toContainText('12.00');
  await page
    .getByRole('radiogroup', { name: 'Lọc theo chỉ số' })
    .getByRole('radio', { name: 'Ao5', exact: true })
    .click();
  await expect(page.getByTestId('solve-row')).toHaveCount(4);
  await page
    .getByRole('radiogroup', { name: 'Lọc theo chỉ số' })
    .getByRole('radio', { name: 'Ao12', exact: true })
    .click();
  await expect(page.getByTestId('solve-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await expect(page.getByTestId('solve-row')).toHaveCount(35);
  await page.getByPlaceholder('Tìm ghi chú hoặc scramble').fill('fifth');
  await expect(page.getByTestId('solve-row')).toHaveCount(1);
  await expect(page.getByTitle('Ao5')).toHaveText('12.00');
  await page.getByRole('button', { name: 'Thống kê', exact: true }).click();
  await page
    .getByRole('radiogroup', { name: 'Phạm vi biểu đồ' })
    .getByRole('radio', { name: 'Toàn phiên' })
    .click();
  await expect(page.locator('.dashboard table')).toContainText('12.00');
  await expect(page.locator('.dashboard table')).toContainText('42.00');
  await expect(page.locator('.plot canvas')).toHaveCount(3);
});
test('history keeps result rows visible on small screens', async ({
  page,
}, testInfo) => {
  const modal = page.getByRole('dialog');
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('m');
    await modal.getByLabel('Thời gian').fill(10 + i + '.00');
    await modal.getByText('Lưu lượt giải').click();
    await expect(modal).toBeHidden();
  }
  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  const rows = page.getByTestId('solve-row');
  await expect(rows).toHaveCount(8);
  const min = page.getByLabel('Từ (giây)');
  const max = page.getByLabel('Đến (giây)');
  const wrap = page.locator('.history-table-wrap');
  const footer = page.locator('.history-footer');
  for (const [width, height] of [
    [495, 645],
    [390, 844],
    [360, 640],
    [320, 568],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    // Active filters add the summary bar and the clear button: the tallest case.
    for (const filtered of [false, true]) {
      await min.fill(filtered ? '10' : '');
      await expect(rows).toHaveCount(8);
      const at = `${width}x${height}${filtered ? ' filtered' : ''}`;
      const box = (await wrap.boundingBox())!;
      expect(box.height, at).toBeGreaterThanOrEqual(240);
      const [a, b] = [(await min.boundingBox())!, (await max.boundingBox())!];
      expect(Math.abs(a.y - b.y), at).toBeLessThan(2);
      const group = (await page.locator('.history-range-group').boundingBox())!;
      expect(b.x + b.width, at).toBeLessThanOrEqual(group.x + group.width);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
        at,
      ).toBeLessThanOrEqual(0);
      // The panel grows with its content, so the pager stays reachable above the nav.
      await footer.scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      const end = (await footer.boundingBox())!;
      // Landscape phones move the nav into the header instead of the bottom edge.
      const bottom = await page
        .locator('.main-nav')
        .evaluate((el) =>
          getComputedStyle(el).position === 'fixed'
            ? el.getBoundingClientRect().top
            : innerHeight,
        );
      expect(end.y + end.height, at).toBeLessThanOrEqual(bottom + 1);
      await page.evaluate(() => scrollTo(0, 0));
      await testInfo.attach(at, {
        body: await page.screenshot(),
        contentType: 'image/png',
      });
    }
  }
});
