import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect } from '@playwright/test';

const DEFAULT_DESCRIPTION =
  'Design systems drift over time. Buoy catches it before it ships. Scan your codebase for hardcoded values, duplicate components, and design system violations.';

const seoPages = [
  { url: '/', titleContains: 'Buoy' },
  { url: '/pricing', titleContains: 'Pricing' },
  { url: '/docs', titleContains: 'Docs' },
  { url: '/features/drift-detection', titleContains: 'Drift' },
];

test.describe('SEO meta tags', () => {
  for (const { url, titleContains } of seoPages) {
    test(`${url} has proper meta tags`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });

      // Title contains expected text
      const title = await page.title();
      expect(title.toLowerCase()).toContain(titleContains.toLowerCase());

      // Meta description is present and >20 chars
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description).toBeTruthy();
      expect(description!.length).toBeGreaterThan(20);

      // OG tags present
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /.+/);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.+/);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /.+/);
    });
  }
});

const noindexRoutes = [
  '/scan/shadcn-ui/ui',
  '/scan/shadcn-ui/ui/map',
  '/scan/shadcn-ui/ui/v/system-map',
  '/ridgeline/linear.app',
  '/ridgeline/p/00000000-0000-0000-0000-000000000000',
];

const indexableLandingPages = [
  '/scan',
  '/ridgeline',
  '/ridgeline/compare',
  '/reports/shadcn-ui/ui',
];

test.describe('On-demand scan and ridgeline detail pages stay out of search indexes', () => {
  for (const url of noindexRoutes) {
    test(`${url} emits noindex, follow`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    });
  }

  for (const url of indexableLandingPages) {
    test(`${url} remains indexable`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    });
  }
});

const sitemapExcludedPaths = [
  '/docs/integrations/figma',
  '/features/coverage',
  '/features/prop-consistency',
  '/integrations/storybook',
  '/unsubscribe',
  '/founding-member/success',
  '/ds',
  '/status',
];

const utilityNoindexPages = [
  '/founding-member/success',
  '/ds',
  '/status',
  '/unsubscribe',
];

const uniqueDescriptionPages = [
  '/one-command',
  '/take-control',
  '/enforce',
  '/your-rules',
];

function sitemapPath(loc: string): string {
  return new URL(loc).pathname.replace(/\/$/, '') || '/';
}

function readBuiltSitemap(): string {
  const candidates = ['dist/sitemap-0.xml', 'dist/client/sitemap-0.xml'];
  for (const rel of candidates) {
    const path = resolve(process.cwd(), rel);
    if (existsSync(path)) return readFileSync(path, 'utf8');
  }
  throw new Error('Built sitemap not found. Run npm run build before tests/seo.spec.ts sitemap checks.');
}

async function loadSitemapXml(request: { get: (url: string) => Promise<{ ok: () => boolean; text: () => Promise<string> }> }): Promise<string> {
  const live = await request.get('/sitemap-0.xml');
  if (live.ok()) return live.text();
  return readBuiltSitemap();
}

test.describe('Sitemap and indexing hygiene', () => {
  test('sitemap excludes redirect stubs and utility pages', async ({ request }) => {
    const xml = await loadSitemapXml(request);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => sitemapPath(match[1]));

    expect(locs).toContain('/pricing');
    expect(locs).toContain('/integrations/figma');
    expect(locs).toContain('/about');

    for (const path of sitemapExcludedPaths) {
      expect(locs, `${path} should be excluded from the sitemap`).not.toContain(path);
    }
  });

  for (const url of utilityNoindexPages) {
    test(`${url} carries noindex`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    });
  }
});

test.describe('Distinct landing-page meta descriptions', () => {
  test('one-command, take-control, enforce, and your-rules each have a unique non-default description', async ({ page }) => {
    const descriptions: string[] = [];

    for (const url of uniqueDescriptionPages) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description, `${url} is missing a meta description`).toBeTruthy();
      expect(description!.length).toBeGreaterThan(20);
      expect(description, `${url} still uses the site default description`).not.toBe(DEFAULT_DESCRIPTION);
      descriptions.push(description!);
    }

    expect(new Set(descriptions).size).toBe(uniqueDescriptionPages.length);
  });
});

test.describe('Figma integration page', () => {
  test('/integrations/figma has a Figma-relevant title and H1', async ({ page }) => {
    await page.goto('/integrations/figma', { waitUntil: 'domcontentloaded' });

    const title = await page.title();
    expect(title.toLowerCase()).toContain('figma');

    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    await expect(h1).toContainText(/figma/i);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.toLowerCase()).toContain('figma');
  });
});

test.describe('llms.txt pricing', () => {
  test('public/llms.txt pricing matches the live /pricing page', async ({ page, request }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });
    const pricingText = await page.locator('main').innerText();
    expect(pricingText).toContain('$149');
    expect(pricingText).toMatch(/\$500/);

    const llms = await request.get('/llms.txt');
    expect(llms.ok()).toBeTruthy();
    const llmsText = await llms.text();

    expect(llmsText).toContain('$149');
    expect(llmsText).toMatch(/\$500/);
    expect(llmsText).not.toContain('$49/month');
    expect(llmsText).not.toContain('$5,000/year');
    expect(llmsText).not.toContain('$5000/year');
  });
});
