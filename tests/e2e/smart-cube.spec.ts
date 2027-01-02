import { createCipheriv } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import type { TwistyPlayer } from 'cubing/twisty';
import { appReady } from './backup-helpers';

const TEST_MAC = 'AB:12:34:56:78:90';
const GAN_KEY = [
  0x01, 0x02, 0x42, 0x28, 0x31, 0x91, 0x16, 0x07, 0x20, 0x05, 0x18, 0x54, 0x42,
  0x11, 0x12, 0x53,
];
const GAN_IV = [
  0x11, 0x03, 0x32, 0x28, 0x21, 0x01, 0x76, 0x27, 0x20, 0x95, 0x78, 0x14, 0x32,
  0x12, 0x02, 0x43,
];

function createGen4Encryptor(mac: string): (plain20: Uint8Array) => number[] {
  const salt = mac
    .split(':')
    .map((h) => parseInt(h, 16))
    .reverse();
  const key = Buffer.from(
    GAN_KEY.map((b, i) => (i < 6 ? (b + salt[i]!) % 0xff : b)),
  );
  const iv = Buffer.from(
    GAN_IV.map((b, i) => (i < 6 ? (b + salt[i]!) % 0xff : b)),
  );
  const encryptBlock = (buf: Buffer, offset: number): void => {
    const cipher = createCipheriv('aes-128-cbc', key, iv);
    cipher.setAutoPadding(false);
    const enc = Buffer.concat([
      cipher.update(buf.subarray(offset, offset + 16)),
      cipher.final(),
    ]);
    enc.copy(buf, offset);
  };
  return (plain20: Uint8Array) => {
    const out = Buffer.from(plain20);
    encryptBlock(out, 0);
    encryptBlock(out, out.length - 16);
    return [...out];
  };
}

function setBits(buf: Uint8Array, startBit: number, len: number, val: number) {
  for (let i = 0; i < len; i++) {
    const bit = (val >> (len - 1 - i)) & 1;
    const pos = startBit + i;
    const byteIdx = pos >> 3;
    const bitIdx = 7 - (pos & 7);
    if (bit) buf[byteIdx]! |= 1 << bitIdx;
    else buf[byteIdx]! &= ~(1 << bitIdx);
  }
}

function buildGen4SolvedFacelets(serial: number): Uint8Array {
  const msg = new Uint8Array(20);
  msg[0] = 0xed;
  msg[1] = 0x0e;
  const dv = new DataView(msg.buffer);
  dv.setUint16(2, serial & 0xffff, true);
  for (let i = 0; i < 7; i++) {
    setBits(msg, 32 + i * 3, 3, i);
    setBits(msg, 53 + i * 2, 2, 0);
  }
  for (let i = 0; i < 11; i++) {
    setBits(msg, 69 + i * 4, 4, i);
    setBits(msg, 113 + i, 1, 0);
  }
  return msg;
}

function buildGen4Battery(level: number): Uint8Array {
  const msg = new Uint8Array(20);
  msg[0] = 0xef;
  msg[1] = 0x01;
  msg[2] = level;
  return msg;
}

function buildGen4Move(
  moveToken: string,
  serial: number,
  cubeTimeMs: number,
): Uint8Array {
  const faceChar = moveToken[0]!;
  const face = 'URFDLB'.indexOf(faceChar);
  const direction = moveToken.endsWith("'") ? 1 : 0;
  const faceMask = [2, 32, 8, 1, 16, 4][face]!;
  const msg = new Uint8Array(20);
  msg[0] = 0x01;
  msg[1] = 0x08;
  const dv = new DataView(msg.buffer);
  dv.setUint32(2, cubeTimeMs >>> 0, true);
  dv.setUint16(6, serial & 0xffff, true);
  msg[8] = ((direction & 0x03) << 6) | (faceMask & 0x3f);
  return msg;
}

function encodeSignMag15(v: number): number {
  const clamped = Math.max(-1, Math.min(1, v));
  const mag = Math.round(Math.abs(clamped) * 0x7fff);
  return clamped < 0 ? 0x8000 | mag : mag;
}

function buildGen4Gyro(q: {
  x: number;
  y: number;
  z: number;
  w: number;
}): Uint8Array {
  const msg = new Uint8Array(20);
  msg[0] = 0xec;
  msg[1] = 0x0a;
  const dv = new DataView(msg.buffer);
  dv.setUint16(2, encodeSignMag15(q.w), false);
  dv.setUint16(4, encodeSignMag15(q.x), false);
  dv.setUint16(6, encodeSignMag15(q.y), false);
  dv.setUint16(8, encodeSignMag15(q.z), false);
  return msg;
}

function expandToQuarterTurns(alg: string): string[] {
  const quarters: string[] = [];
  for (const token of alg.trim().split(/\s+/)) {
    if (!token) continue;
    if (token.endsWith('2')) {
      const f = token[0]!;
      quarters.push(f, f);
    } else {
      quarters.push(token);
    }
  }
  return quarters;
}

function invertQuarterTurns(quarters: readonly string[]): string[] {
  return [...quarters]
    .reverse()
    .map((m) => (m.endsWith("'") ? m[0]! : `${m}'`));
}

test('GAN i4 Gen4 BLE: live 3D face moves, gyro rotation + reset, and hands-free solve', async ({
  page,
  isMobile,
}) => {
  // Long end-to-end flow: connect, scramble, solve, CFOP and reconstruction replay.
  test.setTimeout(60_000);
  const encrypt = createGen4Encryptor(TEST_MAC);
  const initialSolvedPacket = encrypt(buildGen4SolvedFacelets(10));
  const initialBatteryPacket = encrypt(buildGen4Battery(85));

  await page.addInitScript(
    ({ solvedBytes, batteryBytes }) => {
      let handshakeSent = false;
      class MockCharacteristic extends EventTarget {
        value: DataView | null = null;
        constructor(readonly kind: 'cmd' | 'state') {
          super();
        }
        async startNotifications() {
          return this;
        }
        async stopNotifications() {
          return this;
        }
        async writeValue() {
          if (handshakeSent) return;
          handshakeSent = true;
          setTimeout(() => {
            const emit = (
              window as unknown as {
                __emitGanPacket?: (bytes: number[]) => void;
              }
            ).__emitGanPacket;
            emit?.(solvedBytes);
            emit?.(batteryBytes);
          }, 15);
        }
      }

      const cmdChar = new MockCharacteristic('cmd');
      const stateChar = new MockCharacteristic('state');

      (
        window as unknown as { __emitGanPacket: (bytes: number[]) => void }
      ).__emitGanPacket = (bytes: number[]) => {
        stateChar.value = new DataView(new Uint8Array(bytes).buffer);
        stateChar.dispatchEvent(new Event('characteristicvaluechanged'));
      };

      const service = {
        uuid: '00000010-0000-fff7-fff6-fff5fff4fff0',
        async getCharacteristic(uuid: string) {
          return uuid.startsWith('0000fff5') ? cmdChar : stateChar;
        },
      };

      const device = Object.assign(new EventTarget(), {
        id: 'mock-gan-i4-id',
        name: 'GANi4_Mock',
        gatt: {
          connected: true,
          async connect() {
            return {
              connected: true,
              async getPrimaryServices() {
                return [service];
              },
            };
          },
          disconnect() {
            this.connected = false;
            device.dispatchEvent(new Event('gattserverdisconnected'));
          },
        },
      });

      Object.defineProperty(navigator, 'bluetooth', {
        configurable: true,
        value: {
          async requestDevice() {
            return device;
          },
        },
      });
    },
    {
      solvedBytes: initialSolvedPacket,
      batteryBytes: initialBatteryPacket,
    },
  );

  await page.goto('/');
  await expect(page.getByTestId('scramble')).toBeVisible();
  await appReady(page);

  const scramble = (await page.getByTestId('scramble').innerText()).trim();

  // Open Smart Cube dialog via unified Bluetooth menu & exercise interactive Live Stepper
  await page.getByTestId('smart-cube-trigger').click();
  await page.getByTestId('bt-menu-smart-cube').click();
  const dialog = page.getByRole('dialog');
  const stepper = dialog.getByTestId('smart-live-stepper');
  await expect(stepper).toBeVisible();
  await expect(stepper.locator('[data-step="1"]')).toHaveAttribute(
    'data-step-state',
    'pending',
  );
  // Expand Step 3 to inspect the bluetooth-internals helper chip
  await stepper.locator('[data-step="3"] .smart-step-trigger').click();
  await expect(
    dialog.locator('code', {
      hasText: 'chrome://bluetooth-internals/#devices',
    }),
  ).toBeVisible();

  await dialog.getByRole('button', { name: /Kết nối GAN Cube/ }).click();
  // Once device is picked and MAC prompt opens, Steps 1 & 2 mark done with picked device badge while Step 3 is active
  await expect(stepper.locator('[data-step="1"]')).toHaveAttribute(
    'data-step-state',
    'done',
  );
  await expect(stepper.locator('[data-step="2"]')).toHaveAttribute(
    'data-step-state',
    'done',
  );
  await expect(stepper.locator('[data-step="2"]')).toContainText('GANi4_Mock');
  await expect(stepper.locator('[data-step="3"]')).toHaveAttribute(
    'data-step-state',
    'active',
  );
  await dialog.getByPlaceholder('AA:BB:CC:DD:EE:FF').fill(TEST_MAC);
  await dialog.getByRole('button', { name: 'Xác nhận' }).click();

  // Connected battery pill (85%) and always-visible center 3D stage appear
  await expect(page.getByTestId('smart-cube-trigger')).toContainText('85%');
  // Connection now keeps device information open until explicitly dismissed.
  await dialog
    .locator('.dialog-footer')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  const stagePlayer = page
    .getByTestId('smart-center-stage')
    .locator('twisty-player');
  await expect(stagePlayer).toBeVisible();

  // Wait until TwistyPlayer's ThreeJS puzzle object is ready and verify DOM stability marker
  await expect
    .poll(() =>
      stagePlayer.evaluate(async (p: TwistyPlayer) => {
        (p as TwistyPlayer & { __sameInstance?: boolean }).__sameInstance =
          true;
        const obj = await p.experimentalCurrentThreeJSPuzzleObject();
        return Boolean(obj);
      }),
    )
    .toBe(true);

  const sendPacket = async (plain: Uint8Array) => {
    const encrypted = encrypt(plain);
    await page.evaluate((bytes) => {
      (
        window as unknown as { __emitGanPacket: (b: number[]) => void }
      ).__emitGanPacket(bytes);
    }, encrypted);
  };

  // 1. Verify GYRO quaternion rotates the 3D Three.js puzzle object, and Reset Gyro restores identity
  await sendPacket(buildGen4Gyro({ x: 0, y: 0, z: 0, w: 1 }));
  const s = Math.SQRT1_2;
  await sendPacket(buildGen4Gyro({ x: 0, y: 0, z: s, w: s }));

  await expect
    .poll(() =>
      stagePlayer.evaluate(async (p: TwistyPlayer) => {
        const obj = await p.experimentalCurrentThreeJSPuzzleObject();
        const q = obj.quaternion;
        return Math.hypot(q.x, q.y, q.z);
      }),
    )
    .toBeGreaterThan(0.25);

  // Trigger Reset Gyro via battery dropdown menu
  await page.getByTestId('smart-cube-trigger').click();
  await page.getByRole('menuitem', { name: /Đặt lại hướng Gyro/ }).click();
  await expect
    .poll(() =>
      stagePlayer.evaluate(async (p: TwistyPlayer) => {
        const obj = await p.experimentalCurrentThreeJSPuzzleObject();
        const q = obj.quaternion;
        return Math.hypot(q.x, q.y, q.z);
      }),
    )
    .toBeLessThan(0.01);

  // 2. Scramble physical cube move-by-move and verify spotlight, progress bar, wrong-turn chips, half-turn, READY glow, and 3D state without remounting!
  let serial = 10;
  let cubeClock = 1000;
  const scrambleTokens = scramble.split(/\s+/).filter(Boolean);
  const scrambleQuarters = expandToQuarterTurns(scramble);
  await expect(page.getByTestId('scramble-progress-count')).toHaveText(
    `0/${scrambleTokens.length}`,
  );
  await expect(page.locator('.scramble-panel .alg-spotlight')).toHaveClass(
    /is-visible/,
  );
  await expect(page.getByTestId('scramble-progress-bar')).toBeVisible();

  // Trigger a wrong turn, verify red undo chip & wrong phase, then undo cleanly
  const wrongFirst = scrambleTokens[0]![0] === 'U' ? 'F' : 'U';
  await sendPacket(
    buildGen4Move(wrongFirst, ++serial & 0xffff, (cubeClock += 60)),
  );
  await expect(page.locator('.scramble-panel')).toHaveAttribute(
    'data-smart-phase',
    'wrong',
  );
  await expect(
    page.locator('.scramble-undo-strip .undo-chip.is-first'),
  ).toHaveText(`${wrongFirst}'`);
  await sendPacket(
    buildGen4Move(`${wrongFirst}'`, ++serial & 0xffff, (cubeClock += 60)),
  );
  await expect(page.locator('.scramble-panel')).toHaveAttribute(
    'data-smart-phase',
    'scrambling',
  );

  let verifiedHalfTurn = false;
  for (const token of scrambleTokens) {
    if (token.endsWith('2')) {
      const f = token[0]!;
      await sendPacket(buildGen4Move(f, ++serial & 0xffff, (cubeClock += 60)));
      if (!verifiedHalfTurn) {
        await expect(page.locator('.scramble-panel')).toHaveAttribute(
          'data-smart-phase',
          'half',
        );
        await expect(
          page.locator('.scramble-panel .alg-spotlight'),
        ).toHaveClass(/is-half/);
        verifiedHalfTurn = true;
      }
      await sendPacket(buildGen4Move(f, ++serial & 0xffff, (cubeClock += 60)));
    } else {
      await sendPacket(
        buildGen4Move(token, ++serial & 0xffff, (cubeClock += 60)),
      );
    }
  }
  await expect(page.locator('.scramble-panel')).toHaveAttribute(
    'data-smart-phase',
    'ready',
  );
  await expect(page.getByTestId('scramble-progress-count')).toHaveText(
    `${scrambleTokens.length}/${scrambleTokens.length}`,
  );

  // Confirm same TwistyPlayer instance (never destroyed on moves) AND non-solved scrambled 3D pattern!
  expect(
    await stagePlayer.evaluate(
      (p) => (p as TwistyPlayer & { __sameInstance?: boolean }).__sameInstance,
    ),
  ).toBe(true);

  await expect
    .poll(() =>
      stagePlayer.evaluate(async (p: TwistyPlayer) => {
        const pat = await p.experimentalModel.currentPattern.get();
        return pat.experimentalIsSolved({
          ignorePuzzleOrientation: true,
          ignoreCenterOrientation: true,
        });
      }),
    )
    .toBe(false);

  // 3. Solve the cube via inverse quarter-turns -> timer auto-starts on 1st move and auto-stops on solved!
  const solutionQuarters = invertQuarterTurns(scrambleQuarters);
  await sendPacket(
    buildGen4Move(solutionQuarters[0]!, ++serial & 0xffff, (cubeClock += 80)),
  );
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'RUNNING',
  );

  for (const sMove of solutionQuarters.slice(1)) {
    serial = (serial + 1) & 0xffff;
    cubeClock += 45;
    await sendPacket(buildGen4Move(sMove, serial, cubeClock));
  }

  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'STOPPED',
  );
  await expect(page.getByTestId('solve-count')).toHaveText('1');

  // Auto post-solve replay opens immediately and can be dismissed with U U' on the cube.
  const postReplay = page.getByTestId('post-solve-replay');
  await expect(postReplay).toBeVisible();
  await expect(postReplay.getByTestId('cube-gesture-bar')).toContainText(
    "U U'",
  );
  await page.waitForTimeout(500);
  serial = (serial + 1) & 0xffff;
  cubeClock += 500;
  await sendPacket(buildGen4Move('U', serial, cubeClock));
  serial = (serial + 1) & 0xffff;
  cubeClock += 120;
  await sendPacket(buildGen4Move("U'", serial, cubeClock));
  await expect(postReplay).not.toBeVisible();

  await expect(page.getByTestId('smart-solve-stats')).toContainText('TPS');
  const timeline = page.locator('.cfop-timeline');
  await expect(timeline.locator('.cfop-hit')).toHaveCount(7);
  await timeline.locator('.cfop-hit').last().focus();
  await expect(timeline.locator('.cfop-tooltip').last()).toBeVisible();
  const trackBox = await timeline.locator('.cfop-track').boundingBox();
  const tipBox = await timeline.locator('.cfop-tooltip').last().boundingBox();
  const hitBox = await timeline.locator('.cfop-hit').last().boundingBox();
  if (!trackBox || !tipBox || !hitBox)
    throw Error('Missing CFOP tooltip geometry');
  const expectedCenter = Math.min(
    trackBox.x + trackBox.width - tipBox.width / 2,
    Math.max(trackBox.x + tipBox.width / 2, hitBox.x + hitBox.width / 2),
  );
  expect(Math.abs(tipBox.x + tipBox.width / 2 - expectedCenter)).toBeLessThan(
    2,
  );
  const stopDiagnostic = await page.evaluate(() => {
    const entry = performance.getEntriesByName('cubision.smart-stop').at(-1) as
      PerformanceMeasure | undefined;
    return entry
      ? { duration: entry.duration, detail: entry.detail as { source: string } }
      : null;
  });
  expect(stopDiagnostic?.detail.source).toBe('MOVE');
  console.log('Smart stop dispatch diagnostic:', stopDiagnostic);
  // Result metrics must not shrink the scramble beneath the 3D stage,
  // and post-solve smart cube content must fit common desktop viewports without vertical clipping.
  const viewports = isMobile
    ? [null]
    : [
        { width: 1280, height: 680 },
        { width: 1440, height: 740 },
        { width: 1920, height: 940 },
      ];
  for (const viewport of viewports) {
    if (viewport) await page.setViewportSize(viewport);
    await expect(async () => {
      const scrambleBox = await page.locator('.scramble-panel').boundingBox();
      const cubeBox = await page
        .getByTestId('smart-center-stage')
        .boundingBox();
      expect(scrambleBox).not.toBeNull();
      expect(cubeBox).not.toBeNull();
      expect(cubeBox!.y).toBeGreaterThanOrEqual(
        scrambleBox!.y + scrambleBox!.height - 1,
      );
      if (viewport) {
        const metricsBox = await page.locator('.metrics-panel').boundingBox();
        const quickBox = await page.locator('.quick-actions').boundingBox();
        expect(metricsBox).not.toBeNull();
        expect(quickBox).not.toBeNull();
        expect(quickBox!.y + quickBox!.height).toBeLessThanOrEqual(
          viewport.height + 1,
        );
        expect(metricsBox!.y + metricsBox!.height).toBeLessThanOrEqual(
          viewport.height + 1,
        );
      }
    }).toPass();
  }

  // Opening CFOP recognition/execution details shows a modal dialog without expanding page height.
  await page.getByTestId('cfop-details-trigger').click();
  const cfopDialog = page.locator('dialog.cfop-dialog');
  await expect(cfopDialog).toBeVisible();
  await expect(cfopDialog.locator('.cfop-kpi-card')).toHaveCount(4);
  await expect(cfopDialog.locator('tbody tr')).toHaveCount(7);
  await expect(cfopDialog.locator('tfoot tr.cfop-total-row')).toHaveCount(1);
  await cfopDialog.getByRole('button', { name: 'Đóng' }).click();
  await expect(cfopDialog).not.toBeVisible();

  // Verify 3D cube returned to solved pattern!
  await expect
    .poll(() =>
      stagePlayer.evaluate(async (p: TwistyPlayer) => {
        const pat = await p.experimentalModel.currentPattern.get();
        return pat.experimentalIsSolved({
          ignorePuzzleOrientation: true,
          ignoreCenterOrientation: true,
        });
      }),
    )
    .toBe(true);

  // 4. The reconstruction (moves only by default) is saved with the solve and replays from details.
  const reconStatus = page.getByTestId('reconstruction-status');
  await expect(reconStatus).toContainText('Đã lưu tái hiện');
  await expect(reconStatus).toContainText(`${solutionQuarters.length} bước`);
  await page
    .getByRole('button', { name: 'Chi tiết lượt giải', exact: true })
    .click();
  const details = page.locator('dialog.solve-detail-dialog');
  await expect(details.getByTestId('detail-reconstruction')).toBeVisible();
  await details.getByTestId('reconstruction-toggle').click();
  const replay = details.getByTestId('reconstruction-player');
  await expect(replay.locator('twisty-player')).toBeVisible();
  await expect(replay).toContainText(`Bước 0/${solutionQuarters.length}`);
  await replay.getByRole('button', { name: 'Bước sau' }).click();
  await expect(replay).toContainText(`Bước 1/${solutionQuarters.length}`);
  const expectedFirst =
    solutionQuarters[0] === solutionQuarters[1]
      ? `${solutionQuarters[0]![0]}2`
      : solutionQuarters[0]!;
  await expect(
    replay.locator('.recon-cfop-card .recon-move-chip.is-current'),
  ).toHaveText(expectedFirst);
  // Seek to the end with the timeline slider (no dedicated End button).
  const position = replay.getByRole('slider', { name: 'Vị trí phát lại' });
  await position.fill((await position.getAttribute('max')) ?? '0');
  await expect(replay).toContainText(
    `Bước ${solutionQuarters.length}/${solutionQuarters.length}`,
  );
  await expect
    .poll(() =>
      replay.locator('twisty-player').evaluate(async (p: TwistyPlayer) => {
        const pat = await p.experimentalModel.currentPattern.get();
        return pat.experimentalIsSolved({
          ignorePuzzleOrientation: true,
          ignoreCenterOrientation: true,
        });
      }),
    )
    .toBe(true);
  await replay.getByRole('button', { name: 'Đầu' }).click();
  await expect
    .poll(() =>
      replay.locator('twisty-player').evaluate(async (p: TwistyPlayer) => {
        const pat = await p.experimentalModel.currentPattern.get();
        return pat.experimentalIsSolved({
          ignorePuzzleOrientation: true,
          ignoreCenterOrientation: true,
        });
      }),
    )
    .toBe(false);
  await replay.getByTestId('reconstruction-play').click();
  await expect(replay).toContainText(
    `Bước ${solutionQuarters.length}/${solutionQuarters.length}`,
    { timeout: 15000 },
  );
});

async function mockDualGan(page: Page) {
  const encrypt = createGen4Encryptor(TEST_MAC);
  await page.addInitScript(
    ({ mac, solved, battery }) => {
      localStorage.setItem(
        'cubision:gan-mac-v1',
        JSON.stringify({ 'id:first': mac, 'id:second': mac }),
      );
      function mockDevice(id: string) {
        class TrackedTarget extends EventTarget {
          override removeEventListener(
            type: string,
            listener: EventListenerOrEventListenerObject | null,
          ) {
            super.removeEventListener(type, listener);
            sessionStorage.setItem(id + ':' + type, 'removed');
          }
        }
        const state = Object.assign(new TrackedTarget(), {
          value: new DataView(new ArrayBuffer(0)),
          async startNotifications() {},
          async stopNotifications() {},
        });
        function send(bytes: number[]) {
          state.value = new DataView(new Uint8Array(bytes).buffer);
          state.dispatchEvent(new Event('characteristicvaluechanged'));
        }
        window.addEventListener(id, (e) => {
          if (e instanceof CustomEvent) send(e.detail);
        });
        let sent = false;
        const cmd = {
          async writeValue() {
            if (!sent) {
              sent = true;
              send(solved);
              send(battery);
            }
          },
        };
        const service = {
          uuid: '00000010-0000-fff7-fff6-fff5fff4fff0',
          async getCharacteristic(uuid: string) {
            return uuid.startsWith('0000fff5') ? cmd : state;
          },
        };
        return Object.assign(new TrackedTarget(), {
          name: 'GAN Mock',
          id,
          gatt: {
            connected: true,
            async connect() {
              return {
                async getPrimaryServices() {
                  return [service];
                },
              };
            },
            disconnect() {
              this.connected = false;
            },
          },
        });
      }
      const first = mockDevice('first'),
        second = mockDevice('second');
      const queue = [first, first, second];
      Object.defineProperty(navigator, 'bluetooth', {
        value: {
          async requestDevice() {
            return queue.shift();
          },
        },
      });
    },
    {
      mac: TEST_MAC,
      solved: encrypt(buildGen4SolvedFacelets(10)),
      battery: encrypt(buildGen4Battery(85)),
    },
  );
  return encrypt;
}

test('dual GAN Gen4: same name, duplicate ID rejected, two independent 3D streams', async ({
  page,
}) => {
  const encrypt = await mockDualGan(page);
  await page.goto('/dev/dual-cube');
  const a = page.getByRole('region', { name: 'Player 1' }),
    b = page.getByRole('region', { name: 'Player 2' });
  await expect(page.locator('twisty-player')).toHaveCount(2);
  await a.getByRole('button').first().click();
  await expect(a).toContainText('85%');
  await b.getByRole('button').first().click();
  await expect(b.getByRole('alert')).toContainText(/other player|người chơi/);
  await b.getByRole('button').first().click();
  await expect(b).toContainText('85%');
  await page.evaluate(
    ({ r, u }) => {
      window.dispatchEvent(new CustomEvent('first', { detail: r }));
      window.dispatchEvent(new CustomEvent('second', { detail: u }));
    },
    {
      r: encrypt(buildGen4Move('R', 11, 500)),
      u: encrypt(buildGen4Move('U', 11, 600)),
    },
  );
  await expect(a.locator('dd').first()).toHaveText('R');
  await expect(b.locator('dd').first()).toHaveText('U');
  for (const panel of [a, b]) {
    await expect
      .poll(() =>
        panel.locator('twisty-player').evaluate(async (p: TwistyPlayer) =>
          (await p.experimentalModel.currentPattern.get()).experimentalIsSolved(
            {
              ignorePuzzleOrientation: true,
              ignoreCenterOrientation: true,
            },
          ),
        ),
      )
      .toBe(false);
  }
  await a.getByRole('button').first().click();
  await expect(a.locator('dd').nth(1)).toHaveText('0');
  await expect(b.locator('dd').nth(1)).toHaveText('1');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(b.locator('dd').nth(1)).toHaveText('0');
  for (const id of ['first', 'second']) {
    for (const type of [
      'gattserverdisconnected',
      'characteristicvaluechanged',
    ]) {
      expect(
        await page.evaluate(
          (key) => sessionStorage.getItem(key),
          id + ':' + type,
        ),
      ).toBe('removed');
    }
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('Battle: shared scramble, independent GANs, settings and teardown without a solve', async ({
  page,
}) => {
  const encrypt = await mockDualGan(page);
  await page.goto('/');
  await appReady(page);
  test.setTimeout(90000);
  const original = await page.getByTestId('scramble').innerText();
  await page.getByRole('button', { name: 'Đấu đôi' }).click();
  await expect(page).toHaveURL(/\/battle$/);
  const alg = page.getByTestId('battle-scramble');
  await expect(alg.first()).toHaveText(/^[URFDLB]/);
  await expect(alg.last()).toHaveText(await alg.first().innerText());
  const a = page.getByRole('region', { name: 'Người chơi 1' });
  const b = page.getByRole('region', { name: 'Người chơi 2' });
  await a.getByRole('button', { name: 'Kết nối', exact: true }).click();
  await expect(a).toContainText('85%');
  await page.evaluate(
    (bytes) =>
      window.dispatchEvent(new CustomEvent('first', { detail: bytes })),
    encrypt(buildGen4Move('R', 11, 500)),
  );
  await expect(a.locator('.metrics b').first()).toHaveText('0');
  await expect(b.locator('.metrics b').first()).toHaveText('0');
  for (const panel of [a, b]) {
    await expect
      .poll(() =>
        panel.locator('twisty-player').evaluate(async (p: TwistyPlayer) =>
          (await p.experimentalModel.currentPattern.get()).experimentalIsSolved(
            {
              ignorePuzzleOrientation: true,
              ignoreCenterOrientation: true,
            },
          ),
        ),
      )
      .toBe(panel === b);
  }
  await a.getByTitle('Đổi tên').click();
  await page.getByRole('textbox', { name: 'Đổi tên' }).fill('Minh');
  await page.keyboard.press('Enter');
  const settings = page.getByRole('button', { name: 'Cài đặt trận đấu' });
  await settings.click();
  const dialog = page.getByRole('dialog', { name: 'Cài đặt trận đấu' });
  for (const format of ['5', '7', 'endless', 'target'])
    await dialog.getByRole('combobox').first().selectOption(format);
  await dialog.getByRole('spinbutton').fill('1');
  await dialog.getByRole('checkbox').first().check();
  await dialog.getByText('Đổi vị trí').click();
  await expect(page.locator('.scoreboard')).toContainText('Chạm 1 · 15s');
  const right = page.getByRole('region', { name: 'Minh' });
  await expect(right).toContainText('Minh');
  expect((await right.boundingBox())!.x).toBeGreaterThan(
    (await b.boundingBox())!.x,
  );
  for (const panel of [right, b]) {
    await expect
      .poll(() =>
        panel
          .locator('twisty-player')
          .evaluate(
            async (p: TwistyPlayer) =>
              [...(await p.experimentalCurrentVantages())].length,
          ),
      )
      .toBe(1);
  }
  const quarters = expandToQuarterTurns(await alg.first().innerText());
  const serial = { first: 11, second: 10 };
  async function send(id: keyof typeof serial, move: string) {
    const n = ++serial[id];
    await page.evaluate(
      ({ id, detail }) => window.dispatchEvent(new CustomEvent(id, { detail })),
      { id, detail: encrypt(buildGen4Move(move, n, n * 100)) },
    );
  }
  await send('first', "R'");
  await expect(right.locator('.alg-spotlight')).toHaveClass(/is-visible/);
  await expect(right.getByTestId('scramble-progress-bar')).toBeVisible();
  await page.screenshot({
    path: 'visual-results/battle-trace-' + page.viewportSize()?.width + '.png',
  });
  const wrong = quarters[0]![0] === 'U' ? 'F' : 'U';
  await send('first', wrong);
  await expect(right.getByTestId('battle-scramble')).toHaveAttribute(
    'data-smart-phase',
    'wrong',
  );
  await expect(right.locator('.undo-chip.is-first')).toHaveText(wrong + "'");
  await expect(right.getByRole('status')).toContainText(
    'Hoàn tác ' + wrong + "'",
  );
  await send('first', wrong + "'");
  for (const move of quarters) await send('first', move);
  const banner = right.getByText(/Inspection ·/);
  await expect(banner).toBeVisible();
  await page.screenshot({
    path: 'visual-results/battle-ready-' + page.viewportSize()?.width + '.png',
  });
  await expect(right.getByTestId('battle-inspect-stage')).toBeVisible();
  const solution = invertQuarterTurns(quarters);
  for (const token of solution) await send('first', token);
  await expect(right.getByRole('status')).toContainText('Đã giải');
  const result = await right.locator('.clock').innerText();
  await expect(page.getByText('Ván tiếp theo')).toHaveCount(0);
  await expect(alg.last()).toBeVisible();
  await b.getByRole('button', { name: 'Kết nối', exact: true }).click();
  await expect(b.getByRole('alert')).toBeVisible();
  await b.getByRole('button', { name: 'Kết nối', exact: true }).click();
  await expect(b).toContainText('85%');
  for (const move of quarters) await send('second', move);
  await expect(b.getByRole('status')).toContainText('Inspection');
  await send('second', solution[0]!);
  await expect(b.getByRole('status')).toContainText('Đang giải');
  await page.waitForTimeout(1000);
  for (const token of solution.slice(1)) await send('second', token);
  await expect(b.getByRole('status')).toContainText('Đã giải');
  await expect(right.locator('.clock')).toHaveText(result);
  await expect(right.locator('.metrics b').first()).toHaveText(
    String(solution.length),
  );

  const summary = page.getByRole('dialog', { name: 'Tổng kết trận đấu' });
  await expect(summary).toBeVisible();
  await expect(summary).toContainText('100%');
  await summary.getByText('Đấu lại').click();
  await expect(page.locator('.scoreboard strong')).toHaveText(['0', '0']);
  await expect(right.locator('.current')).toHaveCount(1);
  await expect(b).toContainText('85%');
  await expect(right.locator('.metrics b').first()).toHaveText('0');
  await expect(right.locator('.clock')).toHaveText('0.00');
  await settings.click();
  await dialog.getByText('Đặt lại trận').click();
  await expect(right.locator('.metrics b').first()).toHaveText('0');
  await expect(right).toContainText('85%');
  await expect(right.locator('.current')).toHaveCount(1);
  await settings.click();
  await dialog.getByRole('checkbox').first().uncheck();
  await dialog.getByRole('checkbox').last().check();
  await page.keyboard.press('Escape');
  for (const token of expandToQuarterTurns(await alg.first().innerText())) {
    await send('first', token);
    await send('second', token);
  }
  await expect(page.locator('.both-ready')).toHaveText(/[123]/);
  await send('first', 'R');
  await expect(right.getByRole('status')).toContainText('Xuất phát sớm');
  await expect(b.getByRole('status')).toContainText('Đang giải');
  await b.getByRole('button', { name: 'Ngắt kết nối' }).click();
  await expect(b.locator('.clock')).toHaveText('DNF');
  await expect(page.locator('.scoreboard b')).toHaveText('Ván 2');
  await expect(alg.last()).toBeVisible();
  await expect(right.locator('.clock')).toHaveText('0.00');
  await expect(right).toContainText('85%');
  await page.locator('.battle > details > summary').click();

  await expect(page.locator('.entry')).toHaveCount(2);
  await page.locator('.entry summary').first().click();
  await expect(page.locator('.entry code').first()).toBeVisible();
  await settings.click();
  page.once('dialog', (d) => d.accept());
  await dialog.getByText('Đặt lại trận').click();
  await expect(page.locator('.clock').first()).toHaveText('0.00');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goBack();
  await expect(page.getByTestId('scramble')).toHaveText(original);
  await expect(page.getByTestId('solve-count')).toHaveText('0');
  for (const id of ['first', 'second'])
    expect(
      await page.evaluate(
        (key) => sessionStorage.getItem(key),
        id + ':characteristicvaluechanged',
      ),
    ).toBe('removed');
  await page.goto('/battle');
  await page.locator('.battle > details > summary').click();
  await expect(page.locator('.entry')).toHaveCount(2);
});

for (const race of [false, true])
  for (const mode of ['KK', 'KS', 'SK']) {
    test('Hybrid ' + mode + (race ? ' Race' : ' Classic'), async ({ page }) => {
      test.setTimeout(60000);
      const encrypt = await mockDualGan(page);
      await page.goto('/battle');
      const sides = page.locator('.arena section');
      const alg = page.getByTestId('battle-scramble').first();
      await expect(alg).toHaveText(/^[URFDLB]/);
      const moves = expandToQuarterTurns(await alg.innerText());
      const keys: string[] = [];
      for (const [i, m] of [...mode].entries()) {
        const side = sides.nth(i);
        if (m === 'K') {
          await side.locator('select').selectOption('keyboard');
          await expect(side.locator('.metrics')).toHaveCount(0);
          keys.push(i ? 'l' : 'a');
        } else {
          await side
            .getByRole('button', { name: 'Kết nối', exact: true })
            .click();
          await expect(side).toContainText('85%');
        }
      }
      await page.getByTitle('Cài đặt trận đấu').click();
      const dialog = page.getByRole('dialog');
      await dialog
        .getByRole('checkbox')
        .nth(race ? 1 : 0)
        .check();
      await page.keyboard.press('Escape');
      let serial = 10;
      async function send(move: string) {
        const detail = encrypt(buildGen4Move(move, ++serial, serial * 100));
        await page.evaluate(
          (detail) =>
            window.dispatchEvent(new CustomEvent('first', { detail })),
          detail,
        );
      }
      if (mode.includes('S')) for (const move of moves) await send(move);
      if (!race) for (const key of keys) await page.keyboard.press(key);
      for (const key of keys) await page.keyboard.down(key);
      await page.waitForTimeout(400);
      for (const key of keys) await page.keyboard.up(key);
      for (const i of [0, 1]) {
        if (race || mode[i] === 'K')
          await expect(sides.nth(i).getByRole('status')).toContainText(
            'Đang giải',
          );
      }
      for (const key of keys) await page.keyboard.press(key);
      if (mode.includes('S'))
        for (const move of invertQuarterTurns(moves)) await send(move);
      await page.locator('.battle > details > summary').click();
      await expect(page.locator('.entry')).toHaveCount(1);
      await page.locator('.entry summary').click();
      await expect(page.locator('.entry')).toContainText('Bàn phím');
    });
  }

for (const control of ['q', 'Space'])
  test(
    'Hybrid custom key ' +
      control +
      ' , simultaneous holds without inspection and repeat protection',
    async ({ page }) => {
      await page.goto('/battle');
      const sides = page.locator('.arena section');
      await expect(page.getByTestId('battle-scramble').first()).toHaveText(
        /^[URFDLB]/,
      );
      for (const i of [0, 1])
        await sides.nth(i).locator('select').selectOption('keyboard');
      await page.getByTitle('Cài đặt trận đấu').click();
      const key = page.getByRole('dialog').locator('select').nth(1);
      await expect(key.locator('option[value="L"]')).toBeDisabled();
      await expect(key.locator('option[value="S"]')).toHaveCount(0);
      await key.selectOption(control.toUpperCase());
      await page.keyboard.press('Escape');
      await page.keyboard.press(control);
      await expect(sides.first().locator('.clock')).toHaveText('0.00');
      await page.keyboard.down(control);
      await page.keyboard.down('l');
      await page.waitForTimeout(400);
      await page.keyboard.down(control);
      await page.keyboard.up(control);
      await page.keyboard.up('l');
      for (const i of [0, 1]) {
        await expect(sides.nth(i).getByRole('status')).toContainText(
          'Đang giải',
        );
        await expect(sides.nth(i).locator('select')).toBeDisabled();
      }
      await page.keyboard.press(control);
      await page.keyboard.press('l');
      await expect(page.locator('.entry')).toHaveCount(1);
    },
  );

for (const size of [
  { width: 844, height: 390 },
  { width: 740, height: 360 },
])
  test(
    'Battle phone landscape ' + size.width + 'x' + size.height,
    async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/battle');
      await expect(page.getByTestId('battle-scramble').first()).not.toHaveText(
        /Generating|Đang tạo|—/,
      );
      const box = async (side: number, part: string) =>
        (await page.locator('.side').nth(side).locator(part).boundingBox())!;
      const geometry = async () => ({
        left: { cube: await box(0, '.model'), clock: await box(0, '.clock') },
        right: { cube: await box(1, '.model'), clock: await box(1, '.clock') },
      });
      // Cubes on the outer edges, info columns beside them, no vertical scroll.
      let g = await geometry();
      expect(g.left.cube.x).toBeLessThan(g.left.clock.x);
      expect(g.right.cube.x).toBeGreaterThan(g.right.clock.x);
      expect(g.left.cube.height).toBeGreaterThan(size.height * 0.55);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollHeight - innerHeight,
        ),
      ).toBeLessThanOrEqual(1);
      // Swapping mirrors by position: player 2 now on the left, cube still outside.
      await page
        .getByRole('button', { name: /Match settings|Cài đặt trận đấu/ })
        .click();
      await page
        .getByRole('button', { name: /Swap players|Đổi vị trí/ })
        .click();
      g = await geometry();
      expect(g.right.cube.x).toBeLessThan(g.right.clock.x);
      expect(g.left.cube.x).toBeGreaterThan(g.left.clock.x);
      // The inspection countdown replaces the scramble without adding height.
      const first = page.locator('.side').first();
      await first.locator('select').selectOption('keyboard');
      await page
        .getByRole('button', { name: /Match settings|Cài đặt trận đấu/ })
        .click();
      await page.getByRole('dialog').getByRole('checkbox').first().check();
      await page.keyboard.press('Escape');
      await page.keyboard.press('a');
      await expect(first.getByTestId('battle-inspect-stage')).toBeVisible();
      await page.screenshot({
        path: 'visual-results/battle-inspect-' + size.width + '.png',
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollHeight - innerHeight,
        ),
      ).toBeLessThanOrEqual(1);
    },
  );

test('Battle touch: hold per side, simultaneous players, extra finger ignored, tap to stop', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('cubision.catPet', JSON.stringify({ enabled: true }));
  });
  await page.goto('/battle');
  const pet = page.locator('.cat-pet-canvas');
  await expect(pet).toHaveAttribute('data-state', /.+/);
  const sides = page.locator('.arena section');
  await expect(page.getByTestId('battle-scramble').first()).toHaveText(
    /^[URFDLB]/,
  );
  for (const i of [0, 1])
    await sides.nth(i).locator('select').selectOption('keyboard');
  const touch = (side: number, part: string, type: string, pointerId: number) =>
    sides
      .nth(side)
      .locator(part)
      .dispatchEvent(type, {
        pointerId,
        pointerType: 'touch',
        isPrimary: pointerId === 1,
        button: 0,
      });
  const status = (i: number) => sides.nth(i).getByRole('status');
  // A quick tap shorter than the 300 ms hold does not start.
  await touch(0, '.clock', 'pointerdown', 1);
  await touch(0, '.clock', 'pointerup', 1);
  await expect(status(0)).not.toContainText('Đang giải');
  // Both players hold at once; the cube area is part of the pad.
  await touch(0, '.clock', 'pointerdown', 1);
  await touch(0, '.shared', 'pointerdown', 3);
  await touch(1, '.model', 'pointerdown', 2);
  await page.waitForTimeout(400);
  await expect(pet).toBeVisible();
  await expect(pet).not.toHaveAttribute('data-state', /paw|stretch|run/);
  for (const i of [0, 1])
    await expect(sides.nth(i).locator('.clock')).toHaveAttribute(
      'style',
      /--green/,
    );
  await touch(0, '.shared', 'pointerup', 3);
  await expect(status(0)).not.toContainText('Đang giải');
  await touch(0, '.clock', 'pointerup', 1);
  await touch(1, '.model', 'pointerup', 2);
  for (const i of [0, 1]) await expect(status(i)).toContainText('Đang giải');
  await expect(pet).toBeHidden();
  await page.waitForTimeout(150);
  for (const [i, id] of [
    [0, 4],
    [1, 5],
  ] as const) {
    await touch(i, '.clock', 'pointerdown', id);
    await touch(i, '.clock', 'pointerup', id);
    await expect(status(i)).toContainText('Đã giải');
  }
  await expect(sides.first().locator('.clock')).not.toHaveText('0.00');
  await expect(pet).toBeVisible();
  await expect(page.locator('.both-ready')).toBeVisible();
});
