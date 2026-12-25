import { expect, test } from '@playwright/test';
import type { TwistyPlayer } from 'cubing/twisty';

test('orbit the current scramble and switch back to its net', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(
    isMobile && browserName !== 'chromium',
    'Touch drag uses Chromium input events',
  );
  await page.goto('/');
  if (process.env.PREVIEW_BUILD) {
    await expect(page.locator('.offline-state')).toHaveAttribute(
      'data-ready',
      'true',
      { timeout: 25000 },
    );
    await page.context().setOffline(true);
    await page.reload();
  }
  const scramble = await page.getByTestId('scramble').innerText();
  if (isMobile) {
    await page.getByRole('button', { name: 'Xem trước cube' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.cube-net svg use')).toHaveCount(54);
    await dialog.getByRole('button', { name: '3D', exact: true }).click();
  } else {
    await expect(page.locator('.cube-net svg use')).toHaveCount(54);
    await page.getByRole('button', { name: '3D', exact: true }).click();
  }
  const player = page.locator('twisty-player');
  const longitude = () =>
    player.evaluate(
      async (p: TwistyPlayer) =>
        (await p.experimentalModel.twistySceneModel.orbitCoordinates.get())
          .longitude,
    );
  await expect
    .poll(() =>
      player.evaluate(async (p: TwistyPlayer) =>
        (await p.experimentalModel.setupAlg.get()).alg.toString(),
      ),
    )
    .toBe(scramble);
  await player.scrollIntoViewIfNeeded();
  const box = await player.boundingBox();
  if (!box) throw Error('Missing orbit surface');
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const initial = await longitude();
  await expect(async () => {
    if (isMobile) {
      const cdp = await page.context().newCDPSession(page);
      try {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        for (const offset of [10, 30, 50])
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: x + offset, y }],
          });
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
      } finally {
        await cdp.detach();
      }
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 50, y, { steps: 6 });
      await page.mouse.up();
    }
    expect(await longitude()).not.toBe(initial);
  }).toPass({ timeout: 10000 });
  await expect(page.locator('.timer-stage')).toHaveAttribute(
    'data-state',
    'IDLE',
  );
  if (!isMobile) {
    await page.getByRole('button', { name: 'Mở rộng hình' }).click();
  }
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('twisty-player')).toBeVisible();
  await dialog.getByRole('button', { name: '2D', exact: true }).click();
  await expect(dialog.locator('.cube-net svg use')).toHaveCount(54);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cube-net svg use')).toHaveCount(54);
  await expect(page.getByTestId('scramble')).toHaveText(scramble);
});
