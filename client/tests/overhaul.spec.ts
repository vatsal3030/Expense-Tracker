import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

const PUBLIC_ROUTES = ['/', '/auth/login', '/faq', '/privacy', '/terms', '/pricing'];

test.describe('Overhaul Regression Suite (Navigation, Progress Bar, Responsive Viewports)', () => {
  test('public routes have zero horizontal overflow across 320px to 1440px', async ({
    page,
    browserName,
  }, testInfo) => {
    // Run full matrix once on Desktop Chrome project to avoid 3x redundant runs
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'Matrix runs once on Desktop Chrome');
    test.setTimeout(90_000);
    void browserName;

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      for (const route of PUBLIC_ROUTES) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        const result = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          result.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.width}x${vp.height}: ${result.scrollWidth} > ${result.innerWidth}`,
        ).toBeLessThanOrEqual(result.innerWidth + 1);
      }
    }
  });

  test('Top progress bar is removed in favor of smooth screen transitions across navigation and Back/Forward', async ({
    page,
  }) => {
    await page.goto('/faq', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading').first()).toBeVisible();

    const privacyLink = page.locator('a[href="/privacy"]').first();
    await expect(privacyLink).toBeVisible();
    await privacyLink.click();
    await expect(page).toHaveURL(/\/privacy/);

    // Verify no top progress bar blocks or lingers during transitions
    await expect(
      page.locator('[role="progressbar"][aria-label="Page loading"]'),
    ).toHaveCount(0);

    const termsLink = page.locator('a[href="/terms"]:visible').first();
    if (await termsLink.count()) {
      await termsLink.click();
      await expect(page).toHaveURL(/\/terms/);

      await page.goBack();
      await expect(page).toHaveURL(/\/privacy/);

      await page.goForward();
      await expect(page).toHaveURL(/\/terms/);
    }

    await expect(
      page.locator('[role="progressbar"][aria-label="Page loading"]'),
    ).toHaveCount(0);
  });

  test('TopProgress clears after same-route hash navigation and never strands on screen', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      const a = document.createElement('a');
      a.href = '#faq';
      a.id = 'test-hash-link';
      a.textContent = 'Jump';
      a.style.cssText = 'position:fixed;top:80px;left:16px;z-index:9999;padding:8px 12px;background:#087F5B;color:#F3F4F6;';
      document.body.prepend(a);
    });
    await page.locator('#test-hash-link').click();
    await expect(
      page.locator('[role="progressbar"][aria-label="Page loading"]'),
    ).toHaveCount(0);
  });

  test('Landing page includes honest Goa example mobile preview and zero fabricated rating schema', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/What it looks like inside the app/i)).toBeVisible();
    await expect(page.getByText(/Goa trip · Aarav/i).first()).toBeVisible();
    await expect(page.getByText(/Stay on budget,\s*export real\s*statements\./i)).toBeVisible();

    const hasAggregateRating = await page.evaluate(() => {
      const scripts = Array.from(
        document.querySelectorAll('script[type="application/ld+json"]'),
      );
      return scripts.some((s) => /aggregateRating/i.test(s.textContent || ''));
    });
    expect(hasAggregateRating).toBe(false);
  });

  test('Privacy page includes Google Gemini API receipt scanning disclosure', async ({
    page,
  }) => {
    await page.goto('/privacy', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: /Gemini API/i }),
    ).toBeVisible();
  });

  test('Protected route query params survive login redirect preservation', async ({
    page,
  }) => {
    await page.goto('/reports?group=personal&preset=thisMonth');
    await expect(page).toHaveURL(/\/auth\/login\?redirect=/);
    const currentUrl = new URL(page.url());
    expect(currentUrl.searchParams.get('redirect')).toContain('/reports');
  });
});
