import { test, expect } from '@playwright/test';

const MARKETPLACE_URL = 'https://github.com/marketplace/buoy-design';
const REPORT_PATH = '/reports/shadcn-ui/ui';

test.describe('Install attribution', () => {
  test('curated report CTA routes through /install?src=report', async ({ page }) => {
    const response = await page.goto(REPORT_PATH, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    const card = page.locator('[data-install-card="report"]');
    await expect(card).toBeVisible();

    const cta = card.locator('a[data-install-cta="report"]');
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', '/install?src=report');
    await expect(card.locator('[data-free-spots]')).toContainText('Free for life for the first 100 installs');

    const marketplaceBypass = card.locator(`a[href*="github.com/marketplace/buoy-design"]`);
    await expect(marketplaceBypass).toHaveCount(0);

    const brokenAppLinks = page.locator('a[href*="github.com/apps/buoy"]');
    await expect(brokenAppLinks).toHaveCount(0);
  });

  for (const src of ['scan', 'report'] as const) {
    test(`GET /install?src=${src} redirects to the marketplace listing`, async ({ request }) => {
      const response = await request.get(`/install?src=${src}`, { maxRedirects: 0 });
      expect(response.status()).toBe(302);
      expect(response.headers()['location']).toBe(MARKETPLACE_URL);
      expect(response.headers()['cache-control']).toBe('no-store');
    });
  }

  test('GET /install?src=../../bad! still redirects to the marketplace listing', async ({ request }) => {
    const response = await request.get('/install?src=../../bad!', { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers()['location']).toBe(MARKETPLACE_URL);
    expect(response.headers()['cache-control']).toBe('no-store');
  });
});
