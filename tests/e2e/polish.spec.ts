import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.describe('polish', () => {
  test('keyboard skip link, route-change focus and keyboard operation', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'No drafts yet' })).toBeVisible();

    // First Tab reaches the skip control; Enter moves focus to main content.
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Skip to content' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    // The next Tab enters the page content, skipping the header navigation.
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('link', { name: 'Go to question bank' }),
    ).toBeFocused();

    // Client-side navigation moves focus to main; Tab then reaches the page's
    // first control and Enter opens the editor with focus in the title field.
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Questions' })
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Questions' }),
    ).toBeVisible();
    await expect(page.locator('#main-content')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'New question' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: 'Add a question' }),
    ).toBeVisible();
    await expect(page.getByLabel('Title')).toBeFocused();

    expect(errors).toEqual([]);
  });

  test('every screen has one h1, an empty state where expected, and no sideways overflow', async ({
    page,
  }) => {
    const errors = collectErrors(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'No drafts yet' })).toBeVisible();
    // With no local data there is no backup reminder.
    await expect(
      page.getByRole('heading', { name: 'Back up your data' }),
    ).toHaveCount(0);

    const visits: Array<[string, string, string]> = [
      ['/#/questions', 'Questions', 'No questions yet'],
      ['/#/history', 'History', 'No submitted attempts yet'],
      ['/#/progress', 'Progress', 'No progress yet'],
      ['/#/settings', 'Settings', 'Writing types'],
      ['/#/write/missing', 'Attempt not found', 'does not exist'],
      ['/#/score/missing', 'Attempt not found', 'does not exist'],
      ['/#/nope', 'Page not found', 'Back to home'],
    ];

    for (const [hash, heading, expectedText] of visits) {
      await page.goto(hash);
      const h1 = page.getByRole('heading', { level: 1 });
      await expect(h1).toHaveCount(1);
      await expect(h1).toHaveText(heading);
      await expect(page.locator('main')).toContainText(expectedText);
      const viewport = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);
    }

    expect(errors).toEqual([]);
  });
});
