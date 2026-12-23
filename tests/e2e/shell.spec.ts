import { expect, test, type Page } from '@playwright/test';

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  return errors;
}

test.describe('app shell', () => {
  test('home renders with navigation and no console errors', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto('/');

    await expect(page).toHaveTitle('Writing Lab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Practise writing, one attempt at a time.',
    );

    const primaryNav = page.getByRole('navigation', { name: 'Primary' });
    await expect(primaryNav.getByRole('link')).toHaveText([
      'Home',
      'Questions',
      'History',
      'Progress',
      'Settings',
    ]);
    await expect(
      primaryNav.getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('aria-current', 'page');

    expect(errors).toEqual([]);
  });

  test('navigates by hash routes and survives reload', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto('/');
    const primaryNav = page.getByRole('navigation', { name: 'Primary' });

    await primaryNav.getByRole('link', { name: 'Questions' }).click();
    await expect(page).toHaveURL(/#\/questions$/);
    await expect(page).toHaveTitle('Questions · Writing Lab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Questions',
    );
    await expect(
      page.getByRole('heading', { name: 'No questions yet' }),
    ).toBeVisible();
    await expect(
      primaryNav.getByRole('link', { name: 'Questions' }),
    ).toHaveAttribute('aria-current', 'page');

    await page.reload();
    await expect(page).toHaveURL(/#\/questions$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Questions',
    );
    await expect(
      page.getByRole('heading', { name: 'No questions yet' }),
    ).toBeVisible();

    const directVisits: Array<[string, string, string]> = [
      ['/#/write/attempt-123', 'Attempt not found', 'does not exist'],
      ['/#/score/attempt-123', 'Attempt not found', 'Self-scoring'],
      ['/#/history', 'History', 'compare two drafts'],
      ['/#/progress', 'Progress', 'No progress yet'],
      ['/#/settings', 'Settings', 'Writing types'],
    ];

    for (const [hash, heading, detail] of directVisits) {
      await page.goto(hash);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.locator('main')).toContainText(detail);
    }

    await page.goto('/#/not-a-real-screen');
    await expect(page).toHaveTitle('Page not found · Writing Lab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Page not found',
    );
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page).toHaveTitle('Writing Lab');

    expect(errors).toEqual([]);
  });

  test('browser back and forward move between screens', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto('/');
    const primaryNav = page.getByRole('navigation', { name: 'Primary' });

    await primaryNav.getByRole('link', { name: 'History' }).click();
    await expect(page).toHaveURL(/#\/history$/);
    await primaryNav.getByRole('link', { name: 'Progress' }).click();
    await expect(page).toHaveURL(/#\/progress$/);

    await page.goBack();
    await expect(page).toHaveURL(/#\/history$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('History');

    await page.goForward();
    await expect(page).toHaveURL(/#\/progress$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Progress',
    );

    expect(errors).toEqual([]);
  });

  test('keyboard skip button moves focus to main content', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto('/');

    await page.keyboard.press('Tab');
    const skipButton = page.getByRole('button', { name: 'Skip to content' });
    await expect(skipButton).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    expect(errors).toEqual([]);
  });

  test('has no horizontal overflow at the current viewport', async ({ page }) => {
    await page.goto('/');
    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await expect(page.getByLabel('Theme')).toBeVisible();
  });
});

test.describe('theme', () => {
  test('follows the system, can be overridden and persists after reload', async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');

    const html = page.locator('html');
    const select = page.getByLabel('Theme');

    await expect(select).toHaveValue('system');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await select.selectOption('light');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      'rgb(244, 247, 251)',
    );

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(select).toHaveValue('light');

    await select.selectOption('dark');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(select).toHaveValue('dark');

    await select.selectOption('system');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveAttribute('data-theme', 'light');

    expect(errors).toEqual([]);
  });

  test('applies the saved theme before the app script runs', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel('Theme').selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Block the module bundle: only the inline bootstrap in index.html runs.
    await page.route('**/assets/*.js', (route) => route.abort());
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
