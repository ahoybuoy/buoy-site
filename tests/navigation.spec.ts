import { test, expect } from '@playwright/test';

const sections = [
  ['Features', '/features/drift-detection'],
  ['Use Cases', '/one-command'],
  ['Compare', '/compare/llm-code-review'],
];

// Every comparison page is linked from the Compare menu.
const compareHrefs = [
  '/compare/llm-code-review',
  '/compare/coderabbit',
  '/compare/greptile',
  '/compare/manual-audits',
  '/compare/eslint',
  '/compare/chromatic',
  '/compare/percy',
  '/compare/figma-plugins',
  '/compare/style-dictionary',
];

test('homepage navigation', async ({ page, isMobile }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const header = page.getByRole('banner');

  await test.step('home, installation and integration destinations', async () => {
    const home = header.getByRole('link', { name: 'Buoy home' });
    await expect.soft(home).toBeVisible();
    await expect.soft(home).toHaveAttribute('href', '/');
    const install = header.getByRole('link', { name: 'Install the app' });
    await expect.soft(install).toBeVisible();
    await expect.soft(install).toHaveAttribute('href', 'https://github.com/marketplace/buoy-design');

    // Integrations are now in the homepage stack list.
    const react = page.getByRole('main').getByRole('link', { name: 'React', exact: true });
    await expect.soft(react).toBeVisible();
    await expect.soft(react).toHaveAttribute('href', '/integrations/react');
  });

  await test.step('footer links', async () => {
    const footer = page.getByRole('navigation', { name: 'Footer' });
    for (const href of ['/privacy', '/terms', '/support']) {
      await expect.soft(footer.locator(`a[href="${href}"]`)).toBeVisible();
    }
  });

  if (isMobile) {
    await test.step('open the menu, check its sections and links, then close it', async () => {
      const button = header.getByRole('button', { name: 'Menu', exact: true });
      const menu = header.locator('#mobile-menu');
      await expect(menu).toBeHidden();
      await button.click();
      await expect(menu).toBeVisible();
      for (const [name, href] of sections) {
        await expect.soft(menu.getByText(name, { exact: true })).toBeVisible();
        await expect.soft(menu.locator(`a[href="${href}"]`)).toBeVisible();
      }
      for (const href of ['/docs', '/pricing', ...compareHrefs]) {
        await expect.soft(menu.locator(`a[href="${href}"]`)).toBeVisible();
      }
      await button.click();
      await expect(menu).toBeHidden();
    });
    return;
  }

  const main = header.getByRole('navigation', { name: 'Main', exact: true });
  await test.step('Docs and Pricing are direct links', async () => {
    for (const href of ['/docs', '/pricing']) {
      await expect.soft(main.locator(`a[href="${href}"]`)).toBeVisible();
    }
  });
  for (const [name, href] of sections) {
    await test.step(`${name} reveals its destination on hover`, async () => {
      const link = main.locator(`a[href="${href}"]`);
      await expect(link).toBeHidden();
      await main.getByRole('button', { name, exact: true }).hover();
      await expect(link).toBeVisible();
      if (name === 'Compare') {
        for (const compareHref of compareHrefs) {
          await expect.soft(main.locator(`a[href="${compareHref}"]`)).toBeVisible();
        }
        await expect.soft(main.locator('a[href^="/compare/"]')).toHaveCount(compareHrefs.length);
      }
    });
  }
});
