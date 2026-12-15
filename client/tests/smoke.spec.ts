import { test, expect } from '@playwright/test';

const IGNORABLE_PAGE_ERROR = /Hydration/i;

test.describe('Owino Client Smoke & Layout Integrity Tests', () => {
  test('homepage renders cleanly with zero fatal errors or horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page).toHaveTitle(/FairShare|Owino/i);

    const main = page.locator('main, body').first();
    await expect(main).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    expect(errors.filter((e) => !IGNORABLE_PAGE_ERROR.test(e))).toHaveLength(0);
  });

  test('auth login and signup routes render without fatal errors or overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const path of ['/auth/login', '/auth/signup']) {
      await page.goto(path);
      await expect(page.getByRole('textbox', { name: /email/i })).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: /continue with google|sign up with google/i,
        }),
      ).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow).toBe(false);
    }

    expect(errors.filter((e) => !IGNORABLE_PAGE_ERROR.test(e))).toHaveLength(0);
  });

  test('auth inputs keep focus while typing and enforce 16px mobile font floor', async ({
    page,
    viewport,
  }) => {
    await page.goto('/auth/login');
    const emailInput = page.getByRole('textbox', { name: /email/i });
    await emailInput.click();
    await emailInput.pressSequentially('user@owino.app');
    await expect(emailInput).toBeFocused();
    await expect(emailInput).toHaveValue('user@owino.app');

    if (viewport && viewport.width < 640) {
      const fontSize = await emailInput.evaluate((el) =>
        parseFloat(window.getComputedStyle(el).fontSize),
      );
      expect(fontSize).toBeGreaterThanOrEqual(16);
    }
  });

  test('unauthenticated visits to protected routes redirect to login with preserve param', async ({
    page,
  }) => {
    for (const protectedPath of ['/spending', '/reports', '/groups', '/settlements']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/auth\/login\?redirect=/);
      await expect(
        page.getByRole('button', { name: /continue with google/i }),
      ).toBeVisible();
    }
  });

  test('unknown route renders custom obsidian 404 recovery experience', async ({
    page,
  }) => {
    const response = await page.goto('/this-route-does-not-exist-404');
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/404 • Route Not Found/i)).toBeVisible();
    await expect(
      page.getByRole('link', { name: /return to dashboard|go home/i }).first(),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
  });
});
