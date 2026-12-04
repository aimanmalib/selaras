/// <reference lib="dom" />
import { expect, test } from '@playwright/test';

const EMEL = process.env.E2E_EMAIL ?? 'owner@example.test';
const KATA = process.env.E2E_PASSWORD ?? 'e2e-only-password';

test('owner signs in by hand, saves a notice, and the public page and API show it', async ({ page, request }) => {
  await page.goto('/contoh/admin');
  await expect(page).toHaveURL(/\/contoh\/admin\/login$/);
  await page.fill('input[name=email]', EMEL);
  await page.fill('input[name=password]', KATA);
  await page.click('form button[type=submit]');
  await expect(page.locator('#selaras-admin')).toBeVisible();

  await page.click('#tab-hours');
  await page.fill('#field-notice-ms', 'Tutup Jumaat 11 Dis: majlis keluarga');
  await page.fill('#field-notice-en', 'Closed Fri 11 Dec: family event');
  await page.click('#action-save');
  await expect(page.locator('#save-ok')).toBeVisible();

  const api = await (await request.get('/contoh/api/tetapan')).json();
  expect(api.notice).toEqual({ ms: 'Tutup Jumaat 11 Dis: majlis keluarga', en: 'Closed Fri 11 Dec: family event' });

  await page.goto('/contoh');
  await expect(page.locator('#notice')).toHaveText('Closed Fri 11 Dec: family event');
  await page.goto('/contoh?lang=ms');
  await expect(page.locator('#notice')).toHaveText('Tutup Jumaat 11 Dis: majlis keluarga');
  await page.goto('/');
  await expect(page.locator('[data-notis]')).toHaveText('Closed Fri 11 Dec: family event');
});

test('a wrong password stays on the sign-in page with an error', async ({ page }) => {
  await page.goto('/contoh/admin/login');
  await page.fill('input[name=email]', EMEL);
  await page.fill('input[name=password]', 'not-the-password');
  await page.click('form button[type=submit]');
  await expect(page.locator('[role=alert]')).toBeVisible();
  await expect(page.locator('#selaras-admin')).toHaveCount(0);
});

test('the dashboard switches language and the page does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.click('a.lang');
  await expect(page).toHaveURL(/\/ms$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ms');
  const lebar = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(lebar[0]).toBeLessThanOrEqual(lebar[1] ?? 0);
});
