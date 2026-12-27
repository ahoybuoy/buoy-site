import { test, expect } from '@playwright/test';
import { expectSiteNavigation } from './fixtures/navigation';

test.describe('Accessibility basics', () => {
  test('homepage heading, image alternatives and navigation', async ({ page, isMobile }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await test.step('homepage has exactly 1 h1', async () => {
      await expect.soft(page.locator('h1')).toHaveCount(1);
    });
    await test.step('all images have alt text', async () => {
      await expect.soft(page.locator('img:not([alt])')).toHaveCount(0);
    });
    await test.step('nav landmark exists on homepage', async () => {
      await expectSiteNavigation(page, isMobile);
    });
  });

  test('docs pages have main and article landmarks', async ({ page }) => {
    await page.goto('/docs', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('article')).toBeVisible();
  });
});
