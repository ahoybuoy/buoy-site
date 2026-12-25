import { test, expect, type Page } from '@playwright/test';

const auditedPages = [
  '/pricing',
  '/services',
  '/contact',
  '/support',
  '/demo',
  '/features/bootstrap',
  '/features/accessibility-checks',
  '/features/drift-detection',
  '/features/duplicate-detection',
  '/features/framework-sprawl',
  '/features/hardcoded-values',
  '/features/naming-consistency',
  '/integrations/github',
  '/docs/integrations/github-actions',
  '/docs/integrations/mcp',
  '/founding-member',
];

const featurePages = [
  '/features/bootstrap',
  '/features/accessibility-checks',
  '/features/drift-detection',
  '/features/duplicate-detection',
  '/features/framework-sprawl',
  '/features/hardcoded-values',
  '/features/naming-consistency',
];

const post100Pages = [
  '/integrations/github',
  '/docs/integrations/github-actions',
  '/founding-member',
];

async function hrefs(page: Page): Promise<string[]> {
  return page.locator('a[href]').evaluateAll((anchors) =>
    anchors.map((anchor) => (anchor as HTMLAnchorElement).getAttribute('href') ?? ''),
  );
}

async function pageHtml(page: Page): Promise<string> {
  return page.content();
}

test.describe('Site claims and broken-link audit', () => {
  for (const url of auditedPages) {
    test(`${url} has no broken rescue, discussions, or token-generation links`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const links = await hrefs(page);
      const html = await pageHtml(page);

      expect(links.some((href) => href.includes('cal.com/tarre/rescue'))).toBe(false);
      expect(links.some((href) => href.includes('github.com/ahoybuoy/buoy/discussions'))).toBe(false);
      expect(links.some((href) => href.includes('/features/token-generation'))).toBe(false);
      expect(html).not.toContain('cal.com/tarre/rescue');
      expect(html).not.toContain('github.com/ahoybuoy/buoy/discussions');
      expect(html).not.toContain('/features/token-generation');
    });
  }

  for (const url of featurePages) {
    test(`${url} does not link to coverage or prop-consistency redirect stubs`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const links = await hrefs(page);

      expect(links.some((href) => href === '/features/coverage' || href.endsWith('/features/coverage'))).toBe(false);
      expect(links.some((href) => href === '/features/prop-consistency' || href.endsWith('/features/prop-consistency'))).toBe(false);
    });
  }

  test('/pricing FAQ and JSON-LD use buoy drift check --fail-on and have no Stripe or checkout links', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    const html = await pageHtml(page);
    const faqText = await page.locator('.pr-faq').textContent();
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    const jsonLdText = jsonLd.join('\n');
    const links = await hrefs(page);

    expect(faqText).toContain('buoy drift check --fail-on');
    expect(faqText).not.toContain('buoy check --fail-on');
    expect(jsonLdText).toContain('buoy drift check --fail-on');
    expect(jsonLdText).not.toContain('buoy check --fail-on');
    expect(html).toContain('free for life for the first 100 installs');
    expect(html).toContain('There is no self-serve checkout on this page');
    expect(html).not.toMatch(/SSO(?! on request)/);

    expect(links.some((href) => /stripe\.com|checkout/i.test(href))).toBe(false);
    expect(links.some((href) => href.includes('/v1/'))).toBe(false);
    await expect(page.locator('a[href="/support?subject=setup#support-form"]').first()).toBeVisible();
  });

  test('/demo uses drift scan and show health', async ({ page }) => {
    await page.goto('/demo', { waitUntil: 'domcontentloaded' });
    const html = await pageHtml(page);

    expect(html).toContain('npx ahoybuoy drift scan');
    expect(html).toContain('npx ahoybuoy show health');
    expect(html).not.toContain('npx ahoybuoy scan');
    expect(html).not.toContain('npx ahoybuoy status');
  });

  test('/docs/integrations/mcp documents the hosted public MCP and local edit-time tools', async ({ page }) => {
    await page.goto('/docs/integrations/mcp', { waitUntil: 'domcontentloaded' });
    const html = await pageHtml(page);

    await expect(page.getByRole('heading', { name: 'Hosted keyless MCP (public repos only)' })).toBeVisible();
    expect(html).toContain('https://api.buoy.design/mcp');
    expect(html).toContain('scan_public_repo');
    expect(html).toContain('get_public_report');
    expect(html).toContain('get_public_design_map');
    expect(html).toContain('context_for_file');
    expect(html).toContain('list_design_tokens');
    expect(html).toContain('find_token_for_value');
    expect(html).toContain('check_ui_against_design_system');
    expect(html).toContain('design_system_context');
    expect(html).toContain('@buoy-design/cli mcp serve');
    expect(html).toMatch(/local/i);
    expect(html).not.toContain('/v1/');
  });

  for (const url of post100Pages) {
    test(`${url} uses the post-100 free-tier wording from /pricing`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const text = (await page.locator('main').textContent()) ?? '';

      expect(text).toMatch(/first 100/i);
      expect(text).toMatch(/1 private repo(?: is)? free with 50 reviewed PRs\/month|one private repo free, with 50 reviewed pull requests a month/i);
      expect(text).toMatch(/public repos stay free/i);
      expect(text).toMatch(/\$149\/month per design system|\$149 a month per design system/);
    });
  }
});
