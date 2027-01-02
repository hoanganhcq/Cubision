import { expect, test, type Page } from '@playwright/test';
import { crc16CcittFalse } from '../../src/adapters/bluetooth/bt-timer';

const GET_SET = 1;
const RUNNING = 3;
const STOPPED = 4;
const HANDS_ON = 6;
const HANDS_OFF = 2;

/** GAN Smart Timer state packet; `ms` is the hardware time of a stop. */
function packet(state: number, ms?: number): number[] {
  const body =
    ms === undefined
      ? [0, state]
      : [
          0,
          state,
          Math.floor(ms / 60000),
          Math.floor(ms / 1000) % 60,
          (ms % 1000) & 0xff,
          (ms % 1000) >> 8,
        ];
  const crc = crc16CcittFalse(new Uint8Array(body));
  return [0xfe, body.length + 4, ...body, crc & 0xff, crc >> 8];
}

/** Two mock timers; `picks` is the order in which the browser chooser returns them. */
async function mockTimers(page: Page, picks: string[]) {
  await page.addInitScript((picks) => {
    function mockDevice(id: string) {
      const state = Object.assign(new EventTarget(), {
        value: new DataView(new ArrayBuffer(0)),
        async startNotifications() {},
        async stopNotifications() {},
      });
      window.addEventListener(id, (e) => {
        if (!(e instanceof CustomEvent)) return;
        state.value = new DataView(new Uint8Array(e.detail).buffer);
        state.dispatchEvent(new Event('characteristicvaluechanged'));
      });
      const device = Object.assign(new EventTarget(), {
        name: 'GAN-' + id,
        id,
        gatt: {
          connected: false,
          async connect() {
            this.connected = true;
            return this;
          },
          disconnect() {
            this.connected = false;
          },
          async getPrimaryService(uuid: string) {
            if (!uuid.startsWith('0000fff0'))
              throw new DOMException('No service', 'NotFoundError');
            return { getCharacteristic: async () => state };
          },
        },
      });
      window.addEventListener(id + ':drop', () =>
        device.dispatchEvent(new Event('gattserverdisconnected')),
      );
      return device;
    }
    const devices: Record<string, ReturnType<typeof mockDevice>> = {
      left: mockDevice('left'),
      right: mockDevice('right'),
    };
    Object.defineProperty(navigator, 'bluetooth', {
      value: { requestDevice: async () => devices[picks.shift()!] },
    });
  }, picks);
  await page.goto('/battle');
  await expect(page.getByTestId('battle-scramble').first()).toHaveText(
    /^[URFDLB]/,
  );
  const sides = page.locator('.arena section');
  return {
    sides,
    status: (i: number) => sides.nth(i).getByRole('status'),
    clock: (i: number) => sides.nth(i).locator('.clock'),
    pick: (i: number, value: string) =>
      sides.nth(i).locator('select').selectOption(value),
    connect: (i: number) =>
      sides
        .nth(i)
        .getByRole('button', { name: 'Kết nối', exact: true })
        .click(),
    send: (id: 'left' | 'right', state: number, ms?: number) =>
      page.evaluate(
        ([id, detail]) =>
          void window.dispatchEvent(new CustomEvent(id, { detail })),
        [id, packet(state, ms)] as const,
      ),
    async enable(nth: number) {
      await page.getByTitle('Cài đặt trận đấu').click();
      await page.getByRole('dialog').getByRole('checkbox').nth(nth).check();
      await page.keyboard.press('Escape');
    },
  };
}

test('Battle Bluetooth Timer Classic: two timers, inspection, hardware time, history', async ({
  page,
}) => {
  const { sides, status, clock, pick, connect, send, enable } =
    await mockTimers(page, ['left', 'left', 'right']);
  for (const i of [0, 1]) {
    await pick(i, 'timer');
    await expect(sides.nth(i).locator('.metrics')).toHaveCount(0);
  }
  await enable(0);
  await connect(0);
  await expect(sides.nth(0)).toContainText('GAN-left');
  await connect(1);
  await expect(sides.nth(1).getByRole('alert')).toContainText(
    'người chơi còn lại',
  );
  await connect(1);
  await expect(sides.nth(1)).toContainText('GAN-right');
  await expect(sides.nth(1).getByRole('alert')).toHaveCount(0);

  // First touch starts inspection only on that side and locks the input method.
  await expect(status(0)).toContainText('Chạm 2 tay');
  await send('left', HANDS_ON);
  await send('left', HANDS_OFF);
  await expect(status(0)).toContainText('Inspection');
  await expect(status(1)).not.toContainText('Inspection');
  // The scramble box becomes a countdown with a draining light around it.
  const box = (i: number) => sides.nth(i).getByTestId('battle-scramble');
  await expect(box(0)).toHaveAttribute('data-smart-phase', 'inspect');
  await expect(box(0).getByTestId('battle-inspect-stage')).toContainText(/1\d/);
  await expect(box(0).locator('.scramble-trace-fill')).toBeVisible();
  await expect(box(1).getByTestId('scramble-progress-bar')).toHaveCount(0);
  await expect(box(1)).toHaveText(/^[URFDLB]/);
  await expect(sides.nth(0).locator('select')).toBeDisabled();
  await send('left', HANDS_ON);
  await expect(clock(0)).not.toHaveAttribute('style', /--green/);
  await send('left', GET_SET);
  await expect(clock(0)).toHaveAttribute('style', /--green/);
  await expect(sides.nth(0)).toContainText('Nhấc tay khỏi timer');
  await page.screenshot({
    path: 'visual-results/battle-timer-' + page.viewportSize()?.width + '.png',
  });
  await send('left', RUNNING);
  await expect(status(0)).toContainText('Đang giải');
  await expect(box(0)).toBeHidden();
  await send('left', STOPPED, 9870);
  await expect(clock(0)).toHaveText('9.87');

  await send('right', HANDS_ON);
  await send('right', HANDS_OFF);
  await send('right', HANDS_ON);
  await send('right', GET_SET);
  await send('right', RUNNING);
  await send('right', STOPPED, 12345);
  await expect(clock(1)).toHaveText(/^12\.34/);
  await expect(page.locator('.scoreboard strong')).toHaveText(['1', '0']);
  await expect(page.locator('.scoreboard b')).toHaveText('Ván 2');
  await expect(sides.nth(0)).toContainText('GAN-left');

  // A late duplicate of the last stop must not touch the new round.
  await send('left', STOPPED, 9870);
  await expect(clock(0)).toHaveText('0.00');
  await page.locator('.battle > details > summary').click();
  await page.locator('.entry summary').click();
  await expect(page.locator('.entry p')).toContainText([
    /./,
    'Bluetooth Timer',
    'Bluetooth Timer',
  ]);
  await expect(page.locator('.entry')).not.toContainText('TPS');

  await sides.nth(0).getByRole('button', { name: 'Ngắt kết nối' }).click();
  await expect(
    sides.nth(0).getByRole('button', { name: 'Kết nối', exact: true }),
  ).toBeVisible();
  await pick(1, 'smart');
  await expect(sides.nth(1)).not.toContainText('GAN-right');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('Battle Bluetooth Timer Race: early lift, GO, dropped link', async ({
  page,
}) => {
  test.setTimeout(60000);
  const { sides, status, clock, pick, connect, send, enable } =
    await mockTimers(page, ['left', 'left']);
  await pick(0, 'timer');
  await pick(1, 'keyboard');
  await connect(0);
  await expect(sides.nth(0)).toContainText('GAN-left');
  await enable(1);
  const confirmKeyboard = async () => {
    await page.keyboard.down('l');
    await page.waitForTimeout(400);
    await page.keyboard.up('l');
  };
  const nextRound = (n: number) =>
    expect(page.locator('.scoreboard b')).toHaveText('Ván ' + n);

  // Lifting from green before the opponent is ready withdraws the confirmation.
  await send('left', HANDS_ON);
  await expect(status(0)).toContainText('Sẵn sàng');
  await send('left', GET_SET);
  await send('left', RUNNING);
  await expect(status(0)).toContainText('Nhấn Reset');
  await send('left', STOPPED, 500);
  await confirmKeyboard();
  await expect(page.locator('.both-ready')).toHaveCount(0);

  await send('left', HANDS_ON);
  await expect(page.locator('.both-ready')).toHaveText(/[123]/);
  await send('left', GET_SET);
  await send('left', RUNNING);
  await expect(status(0)).toContainText('Xuất phát sớm');
  await expect(status(1)).toContainText('Đang giải');
  await page.keyboard.press('l');
  await nextRound(2);

  await send('left', STOPPED, 900);
  await confirmKeyboard();
  await send('left', HANDS_ON);
  await send('left', GET_SET);
  await expect(status(0)).toContainText('Đang giải');
  await page.waitForTimeout(500);
  await send('left', RUNNING);
  await send('left', STOPPED, 100);
  // Race adds the reaction time after GO to the 0.10 s hardware time.
  await expect(status(0)).toContainText('Đã giải');
  expect(Number(await clock(0).innerText())).toBeGreaterThan(0.5);
  await page.waitForTimeout(300);
  await page.keyboard.press('l');
  await nextRound(3);

  await confirmKeyboard();
  await send('left', HANDS_ON);
  await expect(status(0)).toContainText('Đang giải');
  await page.evaluate(() => void window.dispatchEvent(new Event('left:drop')));
  await expect(clock(0)).toHaveText('DNF');
  await expect(status(1)).toContainText('Đang giải');
});
