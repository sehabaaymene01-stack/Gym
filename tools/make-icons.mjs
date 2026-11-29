// Renders the app icon to PNG sizes with the preinstalled Chromium (run once: node tools/make-icons.mjs)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFile } from 'node:fs/promises';

const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0b0d10"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
    <rect x="56" y="56" width="400" height="400" rx="96" fill="#14171c" stroke="#272c35" stroke-width="6"/>
    <path d="M136 344 L216 264 L280 312 L376 184" fill="none" stroke="#ff6b3d" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M318 176 H384 V242" fill="none" stroke="#ff6b3d" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`;

const b = await chromium.launch();
const page = await b.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['apple-touch-icon.png', 180, 0], ['icon-512-maskable.png', 512, 60]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg(pad).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await writeFile(new URL(`../icons/${name}`, import.meta.url), await page.screenshot({ omitBackground: false }));
}
await b.close();
console.log('icons ok');
