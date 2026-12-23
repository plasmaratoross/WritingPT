import { expect, test } from '@playwright/test';

const DEV_URL = 'http://127.0.0.1:5174';

interface CheckResult {
  name: string;
  ok: boolean;
  error?: string;
}

test('data layer works against real IndexedDB in the browser', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  await page.goto(`${DEV_URL}/tests/browser/data-harness.html`);
  await page.waitForFunction(
    () =>
      Array.isArray(
        (window as unknown as { __dataCheckResults?: unknown })
          .__dataCheckResults,
      ),
    undefined,
    { timeout: 30_000 },
  );

  const results = await page.evaluate(
    () =>
      (window as unknown as { __dataCheckResults?: CheckResult[] })
        .__dataCheckResults ?? [],
  );
  const failures = results.filter((result) => !result.ok);

  expect(failures).toEqual([]);
  expect(results).toHaveLength(7);
  expect(errors).toEqual([]);
});
