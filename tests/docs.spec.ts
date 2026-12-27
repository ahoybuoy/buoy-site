import { test, expect } from '@playwright/test';

const sidebarSections = [
  'Getting Started',
  'GitHub App',
  'buoy dock',
  'buoy drift',
  'buoy show',
  'AI Integration',
  'Concepts',
];

test('documentation navigation', async ({ page, isMobile }) => {
  await page.goto('/docs', { waitUntil: 'domcontentloaded' });

  if (isMobile) {
    // The docs layout uses a native disclosure in place of the overlay.
    const summary = page.locator('main details:has(nav[aria-label="Documentation"]) > summary');
    const links = page.getByRole('navigation', { name: 'Documentation' });
    await test.step('open and close the documentation list', async () => {
      await expect(links).toBeHidden();
      await summary.click();
      await expect(links).toBeVisible();
      await expect(links.locator('a[href="/docs/installation"]')).toBeVisible();
      await summary.click();
      await expect(links).toBeHidden();
    });
    return;
  }

  const sidebar = page.getByRole('complementary', { name: 'Documentation' });
  await test.step('sidebar shows all sections', async () => {
    for (const section of sidebarSections) {
      await expect.soft(sidebar.getByText(section, { exact: true })).toBeVisible();
    }
  });

  await test.step('follow Installation and check the active page', async () => {
    const installation = sidebar.locator('a[href="/docs/installation"]');
    await installation.click();
    await expect(page).toHaveURL(/\/docs\/installation\/?$/);
    await expect(installation).toHaveAttribute('aria-current', 'page');
    await expect(installation).toHaveClass(/\bis-active\b/);
  });
});
