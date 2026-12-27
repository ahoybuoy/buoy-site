import { test, expect } from '@playwright/test';

test.describe('Lead magnet form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/drift-checklist', { waitUntil: 'domcontentloaded' });
  });

  test('successful submission shows success message', async ({ page }) => {
    await page.route('**/api/subscribe', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Subscribed!' }),
      })
    );

    // Page has two instances of the form; target the first
    const form = page.locator('#lead-form-drift-checklist').first();
    await form.locator('input[name="email"]').fill('test@example.com');
    await form.locator('button[type="submit"]').click();

    await expect(page.locator('#lead-form-drift-checklist-success').first()).toBeVisible();
    await expect(form).toBeHidden();
  });

  test('failed submission shows error message', async ({ page }) => {
    await page.route('**/api/subscribe', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Server error' }),
      })
    );

    const form = page.locator('#lead-form-drift-checklist').first();
    await form.locator('input[name="email"]').fill('test@example.com');
    await form.locator('button[type="submit"]').click();

    await expect(page.locator('#lead-form-drift-checklist-error').first()).toBeVisible();
  });

  test('email field has required and type=email validation', async ({ page }) => {
    const emailInput = page.locator('#lead-form-drift-checklist input[name="email"]').first();
    await expect(emailInput).toHaveAttribute('required', '');
    await expect(emailInput).toHaveAttribute('type', 'email');
  });
});

test.describe('Support form', () => {
  test('shows a pending submission and then confirms success', async ({ page }) => {
    await page.goto('/support', { waitUntil: 'domcontentloaded' });

    // Hold the mock response until the pending state has been observed.
    let release!: () => void;
    const ready = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/api/support', async (route) => {
      await ready;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Message sent successfully' }),
      });
    });

    const submit = page.locator('#support-form button[type="submit"]');
    try {
      await test.step('the button stays disabled while the response is pending', async () => {
        await page.locator('#name').fill('Test User');
        await page.locator('#email').fill('test@example.com');
        await page.locator('#subject').selectOption('general');
        await page.locator('#message').fill('Hello, this is a test message.');
        await submit.click();
        await expect(submit).toContainText('Sending...');
        await expect(submit).toBeDisabled();
      });
    } finally {
      release();
    }

    await test.step('success is visible and the button is usable again', async () => {
      const status = page.locator('#form-status');
      await expect(status).toBeVisible();
      await expect(status).toContainText('Message sent');
      await expect(submit).toBeEnabled();
    });
  });
});
