import { expect, test } from '@playwright/test';

test('tab snapshots keep mobile navigation above clipped content', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const buttons = page.locator('.main-nav button');
  for (const index of [2, 1, 0, 3, 2, 0, 2, 1, 3, 0]) {
    await buttons.nth(index).click();
    await expect(buttons.nth(index)).toHaveAttribute('aria-current', 'page');
    if (testInfo.project.name === 'mobile-chromium') {
      const layers = await page.evaluate(() => {
        const root = document.documentElement;
        return {
          nav: getComputedStyle(document.querySelector('.main-nav')!)
            .viewTransitionName,
          layer: getComputedStyle(
            root,
            '::view-transition-group(tab-navigation)',
          ).zIndex,
          clip: getComputedStyle(root, '::view-transition-group(tab-content)')
            .clipPath,
        };
      });
      if (layers.nav === 'tab-navigation') {
        expect(layers.layer).toBe('1');
        expect(layers.clip).not.toBe('none');
      }
    }
  }
});
