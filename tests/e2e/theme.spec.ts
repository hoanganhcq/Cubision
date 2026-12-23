import { expect, test } from '@playwright/test';

test('theme reveals from the toggle in both directions and respects reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({
    reducedMotion: 'no-preference',
    colorScheme: 'dark',
  });
  await page.goto('/');
  const shell = page.locator('.app-shell');
  await page.evaluate(() => {
    document.addEventListener('animationstart', (event) => {
      if (event.animationName === 'reveal-theme') {
        const root = document.documentElement;
        root.dataset.origin = root.style.getPropertyValue('--reveal-origin');
      }
    });
  });
  for (const [label, theme] of [
    ['Chuyển giao diện sáng', 'light'],
    ['Chuyển giao diện tối', 'dark'],
  ] as const) {
    const toggle = page.getByRole('button', { name: label });
    await expect(toggle).toBeEnabled();
    const origin = await toggle.evaluate((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return `${x + width / 2}px ${y + height / 2}px`;
    });
    await toggle.click();
    await expect(shell).toHaveAttribute('data-theme', theme);
    await expect(page.locator('html')).toHaveAttribute('data-origin', origin);
    await expect(page.locator('.theme-reveal')).toHaveCount(0);
    await page.evaluate(() => delete document.documentElement.dataset.origin);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Chuyển giao diện sáng' }).click();
  await expect(shell).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).not.toHaveClass(/theme-reveal/);
});
