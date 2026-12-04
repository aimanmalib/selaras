// Renders the brand mark (brand/logo.svg) to the PNG the agent card points at and to /favicon.ico.
// 8004scan and chat apps show the card image as a bitmap, and browsers ask for /favicon.ico on their own.
// Usage: node scripts/logo-png.mjs   → public/brand/logo.png (512 px) + public/favicon.ico (16, 32, 48 px PNG entries)
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync('brand/logo.svg', 'utf8');
const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

async function render(page, px) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<style>html,body{margin:0;background:transparent}img{display:block}</style><img src="${src}" width="${px}" height="${px}">`);
  await page.waitForFunction('document.images[0].complete');
  return page.screenshot({ type: 'png', omitBackground: true });
}

/** An .ico file whose entries are PNG images (supported by every current browser). */
function ico(entries) {
  const head = Buffer.alloc(6 + 16 * entries.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(entries.length, 4);
  let offset = head.length;
  entries.forEach(({ px, png }, i) => {
    const o = 6 + 16 * i;
    head.writeUInt8(px >= 256 ? 0 : px, o);
    head.writeUInt8(px >= 256 ? 0 : px, o + 1);
    head.writeUInt16LE(1, o + 4);
    head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(png.length, o + 8);
    head.writeUInt32LE(offset, o + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...entries.map((e) => e.png)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  mkdirSync('public/brand', { recursive: true });
  writeFileSync('public/brand/logo.png', await render(page, 512));
  const kecil = [];
  for (const px of [16, 32, 48]) kecil.push({ px, png: await render(page, px) });
  writeFileSync('public/favicon.ico', ico(kecil));
  console.log('wrote public/brand/logo.png and public/favicon.ico');
} finally {
  await browser.close();
}
