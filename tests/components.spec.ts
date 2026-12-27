import { test, expect } from '@playwright/test';

test('homepage copy button switches from copy to confirmation', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write']);
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const panel = page.getByRole('tabpanel', { name: 'Agent Skill' });
  const copy = panel.getByRole('button', { name: 'Copy agent prompt' });
  const checkmark = copy.locator('svg path[d="M5 13l4 4L19 7"]');
  await expect(copy).toBeVisible();
  await expect(copy.locator('svg')).toBeVisible();
  await expect(checkmark).toHaveCount(0);
  const prompt = await panel.locator('pre').innerText();
  expect(prompt.trim()).not.toBe('');
  await expect(copy).toHaveAttribute('data-copy', prompt);

  await copy.click();
  await expect(checkmark).toBeVisible();
});

test('pricing page', async ({ page }) => {
  await page.route('**/api/installs', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ installs: 5, remaining: 95, maxSpots: 100 }),
    })
  );
  await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

  await test.step('three pricing tiers are visible in order', async () => {
    const plans = page.getByRole('main').getByRole('article');
    await expect.soft(plans).toHaveCount(3);
    await expect.soft(plans.getByRole('heading', { level: 2 })).toHaveText([
      'Open source', 'GitHub App', 'Organization',
    ]);
  });

  await test.step('free-for-life counter shows spots left', async () => {
    await expect.soft(page.locator('[data-free-spots]').first()).toContainText('95 left');
  });

  await test.step('FAQ opens and closes', async () => {
    const faq = page.locator('main details').first();
    const summary = faq.locator('summary');
    const answer = faq.locator('div');
    await expect(faq).not.toHaveAttribute('open', '');
    await expect(answer).toBeHidden();
    await summary.click();
    await expect(faq).toHaveAttribute('open', '');
    await expect(answer).toBeVisible();
    await summary.click();
    await expect(faq).not.toHaveAttribute('open', '');
    await expect(answer).toBeHidden();
  });
});
