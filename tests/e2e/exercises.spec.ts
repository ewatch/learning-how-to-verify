import { test, expect } from '@playwright/test';

const PAGES = ['tdd', 'regression-tests', 'snapshot-tests', 'contract-tests', 'contracts', 'lint', 'test-integrity', 'security-scanning'];

// Cover all exercises, both languages and both viewports without a 4x matrix:
// desktop checks English, mobile checks German.
test('all exercise simulators mount without errors or horizontal overflow', async ({ page }, testInfo) => {
  const lang = testInfo.project.name === 'mobile' ? 'de' : 'en';
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  for (const id of PAGES) {
    await page.goto(`/${lang}/practices/${id}/`);
    await page.locator('#try').scrollIntoViewIfNeeded();
    await expect(page.locator('#try .sim').first(), id).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#try'), id).not.toContainText(/Exercise coming soon|Übung folgt/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id).toBe(true);
  }
  expect(errs).toEqual([]);
});
