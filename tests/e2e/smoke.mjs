import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const srv = spawn('node', ['tools/serve.mjs'], { env: { ...process.env, PORT: '8091' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto('http://localhost:8091/');
await page.waitForSelector('.onb');
await page.click('text=Commencer');
await page.fill('input[name=age]', '26'); await page.fill('input[name=heightCm]', '177'); await page.fill('input[name=weightKg]', '60'); await page.fill('input[name=targetKg]', '75');
await page.click('button:has-text("Suivant")');
await page.click('button:has-text("Suivant")');
await page.click('button:has-text("Suivant")');
await page.click('button:has-text("Créer mon programme")');
await page.waitForSelector('.hero');
for (const r of ['home', 'train', 'train?view=month', 'train?view=program', 'train?view=history', 'food', 'food?tab=plan', 'food?tab=grocery', 'food?tab=recipes', 'progress', 'progress?tab=training', 'progress?tab=body', 'progress?tab=milestones', 'tri', 'coach', 'settings', 'settings?tab=schedule', 'settings?tab=reminders', 'settings?tab=data']) {
  await page.goto('http://localhost:8091/#/' + r);
  await page.waitForTimeout(250);
  const err = await page.$('.error-card');
  if (err) errs.push(r + ': ' + (await err.innerText()));
}
// open first workout
await page.goto('http://localhost:8091/#/train');
await page.waitForTimeout(200);
const id = await page.evaluate(() => document.querySelector('.wchip')?.dataset.id);
await page.goto('http://localhost:8091/#/workout/' + id);
await page.waitForTimeout(300);
if (await page.$('.error-card')) errs.push('workout: ' + await (await page.$('.error-card')).innerText());
console.log(errs.length ? errs.join('\n') : 'NO ERRORS');
await b.close(); srv.kill();
