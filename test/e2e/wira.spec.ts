import { expect, test } from '@playwright/test';

// Every swapped hero word must fit inside the text column, not just the page: <main> clips overflow, so a page-wide
// scrollWidth check cannot see a word hidden under the ledger stage. All three words are checked, not only the one shown.
const LEBAR = [
  [1440, 900],
  [1024, 768],
  [390, 844],
  [320, 700],
] as const;

for (const laluan of ['/', '/ms']) {
  for (const [w, h] of LEBAR) {
    test(`hero words fit the column on ${laluan} at ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(laluan);
      await page.waitForLoadState('networkidle');
      const lajur = await page.locator('.hero > div').first().boundingBox();
      expect(lajur).not.toBeNull();
      const kata = page.locator('.swap span');
      await expect(kata).toHaveCount(3);
      for (let i = 0; i < 3; i++) {
        const b = await kata.nth(i).boundingBox();
        expect(b, `word ${i}`).not.toBeNull();
        expect((b?.x ?? 0) + (b?.width ?? 0), `word ${i} right edge`).toBeLessThanOrEqual((lajur?.x ?? 0) + (lajur?.width ?? 0) + 0.5);
      }
    });
  }
}
