import { expect, test } from '@playwright/test';

// P6b-a (R4, H6): the run button starts a job and the page polls it; five runs in a row finish on the fake driver.
// The default budget for fresh paid reads is 0, so every run here is a zero-budget run that shows the last paid read
// (or none) instead of paying. The fake driver is labelled on the page.
test('five runs in a row finish on /cuba, each through the vault and the public check', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/cuba');
  await expect(page.locator('.cuba-pemandu')).toContainText('Simulated vault (fake driver).');
  const butang = page.locator('[data-cuba-butang]');
  for (let n = 0; n < 5; n++) {
    await butang.click();
    await expect(page.locator('[data-status]')).toHaveText('Done. Every step finished.', { timeout: 15_000 });
    await expect(page.locator('[data-langkah="vault"]')).toHaveAttribute('data-keadaan', 'ok');
    await expect(page.locator('[data-langkah="verify"]')).toHaveAttribute('data-keadaan', 'ok');
    await expect(page.locator('[data-langkah="pay"]')).toHaveAttribute('data-keadaan', 'langkau');
    await expect(page.locator('[data-langkah="rule"] [data-hasil]')).not.toBeEmpty();
    await expect(page.locator('[data-notis]')).toBeVisible();
    await expect(butang).toBeEnabled();
  }
});

test('the Malay page labels the fake driver and after a run every block fits a 320 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/ms/cuba');
  await expect(page.locator('.cuba-pemandu')).toContainText('Peti simulasi (pemandu palsu).');
  await page.locator('[data-cuba-butang]').click();
  await expect(page.locator('[data-status]')).toHaveText('Selesai. Setiap langkah siap.', { timeout: 15_000 });
  for (const s of ['.cuba-pemandu', '[data-cuba-butang]', '.cuba-langkah', '.cuba-notis', '.acts']) {
    const b = await page.locator(s).first().boundingBox();
    expect(b, s).not.toBeNull();
    expect((b?.x ?? 0) + (b?.width ?? 0), `${s} right edge`).toBeLessThanOrEqual(320);
  }
});
