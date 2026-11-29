import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = spawn('node', ['tools/serve.mjs'], { env: { ...process.env, PORT: '8092' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const base = 'http://localhost:8092/';
await page.goto(base);
await page.waitForSelector('.onb');
await page.screenshot({ path: 'tests/e2e/screens/00-onb.png' });
await page.click('text=Commencer');
await page.fill('input[name=age]', '26'); await page.fill('input[name=heightCm]', '177'); await page.fill('input[name=weightKg]', '60'); await page.fill('input[name=targetKg]', '75');
await page.click('button:has-text("Suivant")');
await page.screenshot({ path: 'tests/e2e/screens/01-knee.png', fullPage: true });
await page.click('button:has-text("Suivant")');
await page.click('button:has-text("Suivant")');
await page.click('button:has-text("Créer mon programme")');
await page.waitForSelector('.hero');
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ['home', 'train', 'food', 'food?tab=plan', 'progress', 'coach'];
for (const r of routes) {
  await page.goto(base + '#/' + r);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `tests/e2e/screens/${r.replace(/[^a-z]/g, '_')}.png`, fullPage: true });
}
await b.close(); srv.kill();
