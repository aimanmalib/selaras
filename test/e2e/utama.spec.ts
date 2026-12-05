import { expect, test } from '@playwright/test';

// JB5: the judge sections on the home page. Each track row opens its row on /bukti, the FAQ opens and closes, and nothing
// spills sideways at phone widths (checked after scrolling, with an answer open).
for (const laluan of ['/', '/ms']) {
  for (const [w, h] of [[1440, 900], [390, 844], [320, 700]] as const) {
    test(`judge sections fit and work on ${laluan} at ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(laluan);
      await expect(page.locator('[data-bukti]')).toHaveCount(6);
      await expect(page.locator('.faq details')).toHaveCount(5);
      const soalan = page.locator('.faq summary').first();
      await soalan.scrollIntoViewIfNeeded();
      await soalan.click();
      await expect(page.locator('.faq details').first()).toHaveAttribute('open', '');
      // Every item, label and stamp in the three sections stays inside the viewport.
      const kotak = page.locator('.jalur-kepala a, .jalur-senarai li, .jalur-senarai .cip, .jalur-senarai .stamp, .faq summary, .faq details[open] p, .jujur li');
      const n = await kotak.count();
      expect(n).toBeGreaterThan(15);
      for (let i = 0; i < n; i++) {
        const b = await kotak.nth(i).boundingBox();
        if (!b) continue;
        expect(b.x, `item ${i} left`).toBeGreaterThanOrEqual(-0.5);
        expect(b.x + b.width, `item ${i} right`).toBeLessThanOrEqual(w + 0.5);
      }
    });
  }
}

test('a proof row opens the matching row on /bukti', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-bukti="T3"]').click();
  await expect(page).toHaveURL(/\/bukti#T3$/);
  await expect(page.locator('tr#T3')).toBeVisible();
});
