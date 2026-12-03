import { test, expect } from '@playwright/test';

test.describe('Goton Frontoffice User Journeys', () => {
  // A returning visitor: the first-visit privacy dialog and cookie banner would cover the page.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('proto_privacy_policy_accepted_v1', 'true');
      localStorage.setItem('proto_cookie_consent_accepted_v1', 'true');
    });
  });

  test('User can navigate between Explore, Create Token, and Analytics', async ({ page }) => {
    // 1. Visit Explore (the app shell; / is the landing page, without the app header)
    await page.goto('/launchpad');
    await expect(page).toHaveTitle(/goton/i);

    // Verify brand logo and navigation
    const brand = page.locator('header').getByText('goton', { exact: true });
    await expect(brand).toBeVisible();

    // 2. Navigate to Create Token view
    const createNavLink = page.locator('header nav').getByRole('link', { name: /create/i });
    if (await createNavLink.isVisible()) {
      await createNavLink.click();
      await expect(page).toHaveURL(/\/create/);
    }

    // 3. Navigate to Analytics view
    const analyticsNavLink = page.locator('header nav').getByRole('link', { name: /analytics/i });
    if (await analyticsNavLink.isVisible()) {
      await analyticsNavLink.click();
      await expect(page).toHaveURL(/\/analytics/);
    }
  });

  test('The landing page at / leads into the launchpad', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page).toHaveTitle(/goton/i);

    await page.locator('a[href="/launchpad"]').first().click();
    await expect(page).toHaveURL(/\/launchpad$/);
    await expect(page.locator('header').getByText('goton', { exact: true })).toBeVisible();
  });

  test('Wallet Modal opens, displays connection options, and closes with ESC', async ({ page }) => {
    await page.goto('/launchpad');

    // Locate Connect Wallet trigger button
    const connectButton = page.getByRole('button', { name: /connect wallet/i });
    await expect(connectButton).toBeVisible();
    await connectButton.click();

    // Without a Reown project id the built-in wallet dialog opens.
    const modal = page.getByRole('dialog');
    await expect(modal.first()).toBeVisible();

    // Press Escape to dismiss
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });

  test('Search Dialog triggers with shortcut and filters tokens', async ({ page }) => {
    await page.goto('/launchpad');

    // Press Cmd+K or Ctrl+K
    await page.keyboard.press('Control+K');

    // The dialog's input (the Explore page has its own filter field).
    const searchInput = page.getByPlaceholder(/search tokens by name/i);
    await expect(searchInput).toBeVisible();
    await searchInput.fill('GOTON');
    await expect(searchInput).toHaveValue('GOTON');
    await page.keyboard.press('Escape');
    await expect(searchInput).toBeHidden();
  });

  test('Mobile viewport: Header and navigation drawer function without horizontal overflow', async ({
    page,
  }) => {
    // Set viewport to standard mobile width (iPhone SE 375x667)
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/launchpad');

    // Verify brand logo
    const brand = page.locator('header').getByText('goton', { exact: true });
    await expect(brand).toBeVisible();

    // Verify no horizontal page overflow
    const hasHorizontalScroll = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalScroll).toBe(false);

    // Verify mobile hamburger menu button exists and is clickable
    const hamburgerBtn = page.locator('header button[aria-label="Toggle navigation menu"]');
    await expect(hamburgerBtn).toBeVisible();
    await hamburgerBtn.click();

    // Verify mobile drawer opened and navigation links are visible
    const exploreMobileLink = page.getByRole('link', { name: /explore/i }).first();
    await expect(exploreMobileLink).toBeVisible();

    const createMobileLink = page.getByRole('link', { name: /create/i }).first();
    await expect(createMobileLink).toBeVisible();

    // Close drawer
    await hamburgerBtn.click();

    // Open Search via mobile search button
    const searchBtn = page.locator('header button[aria-label="Search"]');
    await expect(searchBtn).toBeVisible();
    await searchBtn.click();

    const searchInput = page.getByPlaceholder(/search tokens by name/i);
    await expect(searchInput).toBeVisible();

    // Close search dialog using mobile close button
    const closeSearchBtn = page.locator('button[aria-label="Close search"]');
    if (await closeSearchBtn.isVisible()) {
      await closeSearchBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }
  });

  test('Tablet viewport: Layout adapts and renders without horizontal scroll', async ({ page }) => {
    // Set viewport to standard tablet width (768x1024)
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    // Verify no horizontal page overflow
    const hasHorizontalScroll = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalScroll).toBe(false);
  });

  test('Navbar renders clean connect wallet button on create page', async ({ page }) => {
    await page.goto('/launchpad/create');
    const connectBtn = page.locator('header').getByRole('button', { name: /connect/i });
    await expect(connectBtn).toBeVisible();
  });
});
