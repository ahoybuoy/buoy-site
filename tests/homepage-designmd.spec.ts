import { test, expect } from '@playwright/test';

const CORE_FRAMING = 'DESIGN.md tells coding agents your rules. Buoy enforces them in code.';

test.describe('Homepage DESIGN.md enforcement and Founding Pass draft', () => {
  test('hero, meta, and visible copy stay on DESIGN.md enforcement without calling Buoy a linter', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const heading = page.getByRole('heading', { level: 1 });
    const headingText = ((await heading.innerText()) ?? '').replace(/\s+/g, ' ').trim();
    expect(headingText).toBe(CORE_FRAMING);

    const visible = ((await page.locator('main').innerText()) ?? '').replace(/\s+/g, ' ');
    expect(visible).toContain(CORE_FRAMING);
    expect(visible.toLowerCase()).toContain('deterministic');
    expect(visible.toLowerCase()).toMatch(/zero llm-per-pr cost/);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description).toBeTruthy();
    expect(description).toContain('DESIGN.md tells coding agents your rules. Buoy enforces them in code.');
    expect(description!.toLowerCase()).toContain('deterministic');
    expect(description!.toLowerCase()).toMatch(/zero llm-per-pr cost/);

    expect(visible.toLowerCase()).not.toContain('linter');
    expect(visible.toLowerCase()).not.toContain('style linter');
    expect(description!.toLowerCase()).not.toContain('linter');
    expect(description!.toLowerCase()).not.toContain('style linter');
  });

  test('Founding Pass $79 one-time draft offer is visible, grandfathered, and has no checkout links', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const offer = page.locator('#founding-pass');
    await expect(offer).toBeVisible();
    await expect(offer.getByRole('heading', { name: /Founding Pass: \$79 one-time/ })).toBeVisible();

    const offerText = ((await offer.innerText()) ?? '').replace(/\s+/g, ' ');
    expect(offerText).toContain('$79');
    expect(offerText.toLowerCase()).toContain('one-time');
    expect(offerText.toLowerCase()).toMatch(/grandfathered and respected/);
    expect(offerText.toLowerCase()).toMatch(/free-for-life/);
    expect(offerText.toLowerCase()).toMatch(/checkout is not live|self-serve checkout is not live/);

    const hrefs = await offer.locator('a[href]').evaluateAll((anchors) =>
      anchors.map((anchor) => (anchor as HTMLAnchorElement).getAttribute('href') ?? ''),
    );
    expect(hrefs.some((href) => /stripe\.com|checkout|buy\.stripe|billing/i.test(href))).toBe(false);
    expect(hrefs.some((href) => href.includes('/support') || href === '#setup')).toBe(true);

    const pageHtml = await page.content();
    expect(pageHtml.toLowerCase()).not.toMatch(/stripe\.com|checkout\.stripe|buy\.stripe/);
  });

  test('setup tabs and pull-request CI safety-net section still render', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const setup = page.locator('#setup');
    await expect(setup).toBeVisible();
    await expect(setup.getByRole('heading', { name: 'Set up Buoy where the agent writes.' })).toBeVisible();
    await expect(setup.getByRole('tab', { name: 'Agent' })).toBeVisible();
    await expect(setup.getByRole('tab', { name: 'CLI' })).toBeVisible();
    await expect(setup.getByRole('tab', { name: 'GitHub App' })).toBeVisible();
    await expect(setup.locator('#panel-agent')).toBeVisible();

    await setup.getByRole('tab', { name: 'CLI' }).click();
    await expect(setup.locator('#panel-cli')).toBeVisible();
    await setup.getByRole('tab', { name: 'GitHub App' }).click();
    await expect(setup.locator('#panel-app')).toBeVisible();

    const ci = page.locator('#ci');
    await expect(ci).toBeVisible();
    await expect(ci.getByRole('heading', { name: 'Pull requests still get a review.' })).toBeVisible();
    await expect(ci.getByText('CI safety net')).toBeVisible();
  });
});
