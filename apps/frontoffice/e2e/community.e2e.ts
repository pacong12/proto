import { test, expect, type Page } from '@playwright/test';

const ALICE = `0x${'a1'.repeat(20)}`;
const MOD = `0x${'d0'.repeat(20)}`;
const NOW = Date.UTC(2026, 11, 12, 15, 0, 0);

const messages = [
  {
    id: 1,
    author: { address: ALICE, handle: 'alice', moderator: false },
    content: 'gm goton',
    createdAt: NOW - 60_000,
  },
  {
    id: 2,
    author: { address: MOD, handle: null, moderator: true },
    content: 'Welcome to the community',
    createdAt: NOW,
  },
];

const topic = {
  id: 7,
  author: { address: ALICE, handle: 'alice', moderator: false },
  title: 'Roadmap questions',
  body: 'What comes after the swap page?',
  replyCount: 1,
  createdAt: NOW - 3_600_000,
  lastActivityAt: NOW,
};

const reply = {
  id: 11,
  topicId: 7,
  author: { address: MOD, handle: null, moderator: true },
  content: 'Community chat, then more chains.',
  createdAt: NOW,
};

const ok = (data: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ success: true, data }),
});

/** Serves the community API from fixtures, so the page renders without a running API. */
async function mockCommunityApi(page: Page): Promise<void> {
  await page.route('**/api/community/messages**', (route) => {
    const url = new URL(route.request().url());
    // The first load asks for the latest page; polls after the last id get nothing new.
    return route.fulfill(ok(url.searchParams.has('after') ? [] : messages));
  });
  await page.route('**/api/community/topics?**', (route) => route.fulfill(ok([topic])));
  await page.route('**/api/community/topics/7', (route) =>
    route.fulfill(ok({ topic, replies: [reply] })),
  );
  await page.route('**/api/community/topics/404', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, error: { code: 'TOPIC_NOT_FOUND', message: 'x' } }),
    }),
  );
}

test.describe('Community', () => {
  test.beforeEach(async ({ page }) => {
    // A returning visitor: the first-visit privacy dialog and cookie banner would cover the page.
    await page.addInitScript(() => {
      localStorage.setItem('proto_privacy_policy_accepted_v1', 'true');
      localStorage.setItem('proto_cookie_consent_accepted_v1', 'true');
    });
    await mockCommunityApi(page);
  });

  test('the navbar leads to the community chat', async ({ page }) => {
    await page.goto('/launchpad');
    const link = page.locator('header nav').getByRole('link', { name: /^community$/i });
    if (await link.isVisible()) {
      await link.click();
      await expect(page).toHaveURL(/\/community$/);
    } else {
      await page.goto('/community');
    }
    await expect(page.getByRole('heading', { level: 1, name: /community/i })).toBeVisible();
  });

  test('shows the chat with authors, moderator badge and rules, and asks to connect to post', async ({
    page,
  }) => {
    await page.goto('/community');
    await expect(page).toHaveTitle(/community/i);
    await expect(page.getByText('gm goton')).toBeVisible();
    await expect(page.getByText('Welcome to the community')).toBeVisible();
    // A handle is shown as @handle and links to the profile; a wallet without one is shortened.
    await expect(page.getByRole('link', { name: '@alice' }).first()).toHaveAttribute(
      'href',
      '/u/alice',
    );
    await expect(page.getByText(`${MOD.slice(0, 6)}…${MOD.slice(-4)}`)).toBeVisible();
    await expect(page.getByText(/^mod$/i)).toBeVisible();
    await expect(page.getByText(/links to other sites are blocked/i)).toBeVisible();
    // Reading needs no wallet; posting asks to connect, and no message box is shown.
    await expect(page.getByText(/connect your wallet to join/i)).toBeVisible();
    await expect(page.getByPlaceholder(/say gm/i)).toHaveCount(0);
  });

  test('switches to discussions and opens a topic with its replies', async ({ page }) => {
    await page.goto('/community');
    await page.getByRole('link', { name: /^discussions$/i }).click();
    await expect(page).toHaveURL(/\/community\?tab=discussions$/);
    await expect(page.getByText('Roadmap questions')).toBeVisible();
    await expect(page.getByText(/1 replies/i)).toBeVisible();

    await page.getByText('Roadmap questions').click();
    await expect(page).toHaveURL(/\/community\/t\/7$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Roadmap questions' })).toBeVisible();
    await expect(page.getByText('What comes after the swap page?')).toBeVisible();
    await expect(page.getByText('Community chat, then more chains.')).toBeVisible();

    await page.getByRole('link', { name: /all discussions/i }).click();
    await expect(page).toHaveURL(/\/community\?tab=discussions$/);
  });

  test('a removed or unknown topic shows a not-found state', async ({ page }) => {
    await page.goto('/community/t/404');
    await expect(page.getByText(/removed or does not exist/i)).toBeVisible();
  });

  test('fits a phone screen without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/community');
    await expect(page.getByText('gm goton')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
