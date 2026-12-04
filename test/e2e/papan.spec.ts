import { expect, test } from '@playwright/test';

// JB1: header links are real touch targets on a phone, the ledger opens on mainnet without raw error codes, and the
// agent card image and favicon answer.
for (const laluan of ['/', '/lejar', '/ms/lejar', '/bukti']) {
  for (const w of [390, 320]) {
    test(`header links are at least 44 px tall and inside the screen on ${laluan} at ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(laluan);
      const pautan = page.locator('.nav a');
      const n = await pautan.count();
      expect(n).toBeGreaterThanOrEqual(4);
      for (let i = 0; i < n; i++) {
        const b = await pautan.nth(i).boundingBox();
        expect(b, `link ${i}`).not.toBeNull();
        expect(b?.height ?? 0, `link ${i} height`).toBeGreaterThanOrEqual(44);
        expect((b?.x ?? 0) + (b?.width ?? 0), `link ${i} right edge`).toBeLessThanOrEqual(w);
      }
    });
  }
}

test('the ledger opens on mainnet and shows no raw error codes', async ({ page }) => {
  await page.goto('/lejar');
  await expect(page.locator('select[name="rangkaian"]')).toHaveValue('mainnet');
  await expect(page.locator('body')).not.toContainText(/upstream_exhausted|http_\d{3}/);
  await page.locator('select[name="rangkaian"]').selectOption('testnet');
  await page.getByRole('button', { name: 'Filter' }).click();
  await expect(page).toHaveURL(/rangkaian=testnet/);
  await expect(page.locator('body')).not.toContainText(/upstream_exhausted|http_\d{3}/);
});

test('the agent card image and the favicon answer 200', async ({ request }) => {
  const kad = await (await request.get('/agent.json')).json() as { image: string };
  const imej = await request.get(new URL(kad.image).pathname);
  expect(imej.status()).toBe(200);
  expect(imej.headers()['content-type']).toBe('image/png');
  expect((await request.get('/favicon.ico')).status()).toBe(200);
});
