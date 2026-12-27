import { expect, type Page } from '@playwright/test';

// The desktop nav stays mounted on small screens, and the footer has
// a separate landmark. Check the controls a visitor can actually use.
export async function expectSiteNavigation(page: Page, isMobile: boolean) {
  const header = page.getByRole('banner');
  if (isMobile) {
    const menu = header.getByRole('button', { name: 'Menu', exact: true });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }
  await expect(header.getByRole('navigation', { name: isMobile ? 'Menu' : 'Main', exact: true })).toBeVisible();
}
