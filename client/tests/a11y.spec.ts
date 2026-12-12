import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Owino WCAG 2.1 AA Accessibility Audits', () => {
  test('homepage has zero critical accessibility violations', async ({ page }) => {
    await page.goto('/');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical',
    );

    expect(criticalViolations).toEqual([]);
  });

  test('login page satisfies accessibility criteria and input labeling', async ({
    page,
  }) => {
    await page.goto('/auth/login');
    await expect(page.locator('form')).toBeVisible();

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical',
    );

    expect(criticalViolations).toEqual([]);
  });

  test('404 page satisfies accessibility criteria', async ({ page }) => {
    await page.goto('/unknown-page-a11y-check');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical',
    );

    expect(criticalViolations).toEqual([]);
  });
});
