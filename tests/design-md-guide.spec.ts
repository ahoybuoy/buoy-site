import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const GUIDE = '/guides/design-md';

test.describe('DESIGN.md guide', () => {
  test('renders 200 with canonical, short meta description, and HowTo plus FAQPage JSON-LD', async ({ page }) => {
    const response = await page.goto(GUIDE, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('DESIGN.md tells coding agents your rules');

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBeTruthy();
    expect(canonical!).toMatch(/^https:\/\/buoy\.design\/guides\/design-md\/?$/);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description).toBeTruthy();
    expect(description!.length).toBeLessThanOrEqual(155);

    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const parsed = blocks.map((block) => JSON.parse(block));
    const types = parsed.map((entry) => entry['@type']);
    expect(types).toContain('HowTo');
    expect(types).toContain('FAQPage');

    const howTo = parsed.find((entry) => entry['@type'] === 'HowTo');
    expect(howTo.step).toHaveLength(3);
    expect(howTo.step.map((step: { name: string }) => step.name)).toEqual([
      'Generate and place DESIGN.md',
      'Wire Buoy MCP into Cursor or Claude Code',
      'Gate pull requests',
    ]);

    const faq = parsed.find((entry) => entry['@type'] === 'FAQPage');
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
    expect(faq.mainEntity.length).toBeLessThanOrEqual(4);
  });

  test('page copy, metadata, and JSON-LD never call Buoy a linter', async ({ page }) => {
    await page.goto(GUIDE, { waitUntil: 'domcontentloaded' });

    const html = await page.content();
    expect(html.toLowerCase()).not.toContain('linter');
    expect(html.toLowerCase()).not.toContain('style linter');

    const title = await page.title();
    expect(title.toLowerCase()).not.toContain('linter');

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description!.toLowerCase()).not.toContain('linter');
  });

  test('primary CTA matches setup, founding pass stays draft-only, and llms.txt lists the guide', async ({ page, request }) => {
    await page.goto(GUIDE, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('link', { name: 'Set up Buoy' })).toHaveAttribute('href', '/#setup');
    await expect(page.getByRole('link', { name: 'Scan a public repo free' })).toHaveAttribute('href', '/scan');
    await expect(page.getByText('Draft only for review. Checkout is not live yet.')).toBeVisible();
    await expect(page.getByText('Founding Pass, $79 one-time')).toBeVisible();
    await expect(page.locator('a[href*="checkout"], a[href*="billing"], a[href*="stripe"]')).toHaveCount(0);

    const llms = await request.get('/llms.txt');
    expect(llms.ok()).toBeTruthy();
    const body = await llms.text();
    expect(body).toContain('https://buoy.design/guides/design-md');
    expect(body.toLowerCase()).not.toMatch(/guides\/design-md[\s\S]{0,80}linter/);

    const source = readFileSync(resolve('public/llms.txt'), 'utf8');
    const guides = source.split('## Guides')[1]?.split('## ')[0] ?? '';
    expect(guides).toContain('/guides/design-md');
  });
});
