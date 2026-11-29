// End-to-end test in a real Chromium with an iPhone viewport.
// Covers: onboarding, moving workouts (with conflict proposal), missed workouts, changing a
// workout, logging sets, logging meals, weight → targets, persistence after reload,
// backup export + restore, offline mode, mobile layout overflow, error handling.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 8093;
const BASE = `http://localhost:${PORT}/`;
const srv = spawn('node', ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
await mkdir('tests/e2e/screens', { recursive: true });

const browser = await chromium.launch();
const results = [];
const errors = [];
async function step(name, fn) {
  try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name, e.message.split('\n').slice(0, 6).join(' | ')]); await page.screenshot({ path: 'tests/e2e/screens/fail-' + results.length + '.png' }).catch(() => {}); }
}

const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
let page = await ctx.newPage();
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
};
watch(page);
await page.clock.install({ time: new Date('2026-11-29T09:00:00') });

const db = (store) => page.evaluate((s) => new Promise((res, rej) => {
  const r = indexedDB.open('forme');
  r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; q.onerror = rej; };
  r.onerror = rej;
}), store);
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(250); };
const settle = () => page.waitForTimeout(300);

await step('onboarding creates a 26-week program', async () => {
  await page.goto(BASE);
  await page.click('text=Commencer');
  await page.fill('input[name=age]', '26'); await page.fill('input[name=heightCm]', '177');
  await page.fill('input[name=weightKg]', '60'); await page.fill('input[name=targetKg]', '75');
  await page.click('button:has-text("Suivant")');
  await page.selectOption('select[name=graft]', 'hamstring');
  await page.click('button:has-text("Suivant")');
  await page.click('button:has-text("Suivant")');
  await page.click('button:has-text("Créer mon programme")');
  await page.waitForSelector('.hero');
  const ws = await db('workouts');
  assert.equal(ws.length, 104);
  assert.equal(ws.sort((a, b) => a.date.localeCompare(b.date))[0].kind, 'baseline');
});

await step('French is the default language and units are metric', async () => {
  const txt = await page.innerText('#view');
  assert.ok(txt.includes('Nutrition du jour') && txt.includes('kcal') && txt.includes('kg'));
});

await step('move a workout onto another session: conflict proposal shown, original kept', async () => {
  const ws = (await db('workouts')).sort((a, b) => a.date.localeCompare(b.date));
  const [a, b] = [ws[0], ws[1]];
  await go(`#/train?view=week&d=${a.date}`);
  await page.click(`.wchip[data-id="${b.id}"]`);
  await page.click('text=Changer la date ou l’heure');
  await page.fill('input[name=date]', a.date);
  await page.click('button:has-text("Vérifier")');
  await page.waitForSelector('text=Ajustements proposés');
  await page.click('form[data-submit="move-apply"] button[type=submit]');
  await settle();
  const after = await db('workouts');
  const nb = after.find((w) => w.id === b.id), na = after.find((w) => w.id === a.id);
  assert.equal(nb.date, a.date);
  assert.equal(nb.originalDate, b.originalDate);
  assert.notEqual(na.date, a.date, 'the other session was moved away');
  assert.ok(nb.history.length && na.history.length);
  const sameDay = after.filter((w) => w.date === a.date && w.status !== 'skipped');
  assert.equal(sameDay.length, 1);
});

await step('drag & drop in week view opens the schedule check', async () => {
  const ws = (await db('workouts')).filter((w) => w.status === 'planned').sort((a, b) => a.date.localeCompare(b.date));
  const w = ws[2];
  await go(`#/train?view=week&d=${w.date}`);
  const chip = await page.$(`.wchip[data-id="${w.id}"]`);
  const box = await chip.boundingBox();
  const vh = page.viewportSize().height;
  let tb = null;
  for (const d of await page.$$('.day')) {
    const bb = await d.boundingBox();
    const date = await d.getAttribute('data-date');
    if (date !== w.date && date >= '2026-11-29' && bb.y > 60 && bb.y + bb.height < vh - 90) tb = bb;
  }
  assert.ok(tb, 'a visible target day');
  await page.mouse.move(box.x + 20, box.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await page.mouse.move(tb.x + 100, tb.y + 20, { steps: 8 });
  await page.mouse.up();
  await settle();
  const moved = (await db('workouts')).find((x) => x.id === w.id);
  const sheet = await page.$('.sheet');
  assert.ok(moved.date !== w.date || sheet, 'moved directly or a proposal sheet opened');
  if (sheet) await page.click('.sheet-wrap >> nth=-1 >> [data-sheet-close] >> nth=1').catch(() => {});
  await page.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach((x) => x.remove()));
});

await step('change a workout: short version', async () => {
  const w = (await db('workouts')).filter((x) => x.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))[3];
  await go(`#/train?view=week&d=${w.date}`);
  await page.click(`.wchip[data-id="${w.id}"]`);
  await page.click('.sheet button:has-text("Version courte")');
  await settle();
  assert.equal((await db('workouts')).find((x) => x.id === w.id).variant, 'short');
});

await step('record a workout: symptom check, sets with kg/reps, finish', async () => {
  const w = (await db('workouts')).find((x) => x.kind === 'legs' && x.status === 'planned');
  await go(`#/workout/${w.id}`);
  await page.click('text=Faire le contrôle');
  await page.click('form[data-submit="symptom-eval"] button[type=submit]');
  await settle();
  const first = page.locator('.ex').first();
  await first.locator('input[data-field=kg]').first().fill('40');
  await first.locator('input[data-field=kg]').first().dispatchEvent('change');
  await first.locator('input[data-field=reps]').first().fill('13');
  await first.locator('input[data-field=reps]').first().dispatchEvent('change');
  await first.locator('.set-check').first().click();
  await settle();
  await page.click('button:has-text("Terminer la séance")');
  await page.fill('textarea[name=notes]', 'Bonne séance');
  await page.click('form[data-submit="finish-save"] button[type=submit]');
  await settle();
  const saved = (await db('workouts')).find((x) => x.id === w.id);
  assert.ok(['completed', 'partial'].includes(saved.status));
  assert.equal(saved.log.notes, 'Bonne séance');
  const set = saved.log.exercises[0].sets[0];
  assert.equal(set.kg, 40); assert.equal(set.reps, 13); assert.equal(set.done, true);
  assert.equal(saved.log.symptomLevel, 'go');
});

await step('symptom red flag stops the session and recommends medical advice', async () => {
  const w = (await db('workouts')).find((x) => x.kind === 'pull' && x.status === 'planned');
  await go(`#/workout/${w.id}`);
  await page.click('text=Faire le contrôle');
  await page.check('form[data-submit="symptom-eval"] input[name=swelling]');
  await page.click('form[data-submit="symptom-eval"] button[type=submit]');
  await page.waitForSelector('text=Arrêtez l’activité aujourd’hui');
  const saved = (await db('workouts')).find((x) => x.id === w.id);
  assert.equal(saved.log.symptomLevel, 'stop');
  await page.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach((x) => x.remove()));
});

await step('log a meal by search + quantity, totals update', async () => {
  await go('#/food');
  await page.locator('[data-act="add-food"][data-slot="lunch"]').click();
  await page.fill('.sheet input.search', 'lentilles');
  await page.waitForTimeout(200);
  await page.click('.sheet .li[data-act="pick-food"][data-id="lentils"]');
  await page.fill('input[name=grams]', '80');
  await page.click('form[data-submit="save-food-entry"] button[type=submit]');
  await settle();
  const e = await db('foodEntries');
  assert.equal(e.length, 1);
  assert.equal(Math.round(e[0].macros.kcal), Math.round(352 * 0.8));
  assert.ok((await page.innerText('#view')).includes('282'));
});

await step('log planned menu and copy yesterday', async () => {
  await page.click('button:has-text("Ajouter le menu prévu")');
  await settle();
  assert.ok((await db('foodEntries')).length >= 5);
  await page.click('[data-act="food-day"] >> nth=1');
  await settle();
  await page.click('button:has-text("Copier la veille")');
  await settle();
  const all = await db('foodEntries');
  assert.ok(all.some((x) => x.date === '2026-11-30'));
});

await step('update weight → nutrition targets recalculated', async () => {
  const before = await page.evaluate(() => import('./js/store.js').then((m) => m.targets().kcal));
  await go('#/progress');
  await page.click('button:has-text("Pesée")');
  await page.fill('input[name=kg]', '64');
  await page.click('form[data-submit="weight-save"] button[type=submit]');
  await settle();
  const after = await page.evaluate(() => import('./js/store.js').then((m) => m.targets().kcal));
  assert.ok(after > before, `${before} -> ${after}`);
  assert.equal((await db('weights')).find((w) => w.date === '2026-11-29').kg, 64);
});

await step('missed workout flow (clock +10 days): options + reasons, never doubling', async () => {
  await page.clock.setFixedTime(new Date('2026-12-09T09:00:00'));
  await page.goto(BASE + '#/home');
  await page.reload();
  await page.waitForSelector('.hero');
  const txt = await page.innerText('#view');
  assert.ok(/Reprise en douceur|Séance non validée/.test(txt));
  if (txt.includes('Reprise en douceur')) {
    await page.click('button:has-text("Voir la proposition")');
    await page.click('[data-confirm="1"]');
    await settle();
    const ws = await db('workouts');
    assert.ok(!ws.some((w) => w.status === 'planned' && w.date < '2026-12-09'), 'no backlog left');
    assert.ok(ws.some((w) => w.variant === 'return'));
  }
});

await step('missed flow for one session: reason → recommendation', async () => {
  await page.clock.setFixedTime(new Date('2026-12-12T09:00:00'));
  await page.goto(BASE + '#/home');
  await page.reload();
  await page.waitForSelector('#view');
  const missed = (await db('workouts')).filter((w) => w.status === 'planned' && w.date < '2026-12-12');
  assert.ok(missed.length, 'there is a missed session');
  const m = missed[missed.length - 1];
  await go(`#/train?view=week&d=${m.date}`);
  await page.click(`.wchip[data-id="${m.id}"]`);
  await page.click('.sheet button:has-text("Que faire ?")');
  await page.click('.chip:has-text("Pas le temps")');
  await page.click('button:has-text("Voir les options")');
  await page.waitForSelector('text=Recommandé');
  assert.ok((await page.innerText('.sheet-wrap >> nth=-1')).includes('Je ne place jamais deux séances exigeantes'));
  await page.click('.sheet-wrap >> nth=-1 >> button:has-text("La sauter")');
  await settle();
});

await step('data persists after reload / restart', async () => {
  const before = (await db('workouts')).filter((w) => w.status === 'completed' || w.status === 'partial').length;
  await page.close();
  page = await ctx.newPage(); watch(page);
  await page.clock.install({ time: new Date('2026-12-12T09:00:00') });
  await page.goto(BASE);
  await page.waitForSelector('.hero');
  const after = (await db('workouts')).filter((w) => w.status === 'completed' || w.status === 'partial').length;
  assert.equal(after, before);
  assert.ok((await db('foodEntries')).length >= 6);
});

let backupPath;
await step('export backup (JSON) and CSV', async () => {
  await go('#/settings?tab=data');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Sauvegarder maintenant")')]);
  backupPath = await dl.path();
  const obj = JSON.parse(await readFile(backupPath, 'utf8'));
  assert.equal(obj.format, 'forme-backup');
  assert.ok(obj.workouts.length >= 104);
  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="csv"][data-k="workouts"]')]);
  const text = await readFile(await csv.path(), 'utf8');
  assert.ok(text.includes('date,time,session,status'));
});

await step('invalid backup is rejected with a clear message', async () => {
  await page.setInputFiles('input[data-change="restore"]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"x"}') });
  await page.waitForSelector('.toast.show.error');
  assert.ok((await page.innerText('.toast')).includes('Sauvegarde invalide'));
});

await step('restore backup into a fresh install', async () => {
  const fresh = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
  const p2 = await fresh.newPage();
  await p2.goto(BASE);
  await p2.waitForSelector('.onb');
  await p2.setInputFiles('input[data-change="restore"]', backupPath);
  await p2.click('[data-confirm="1"]');
  await p2.waitForSelector('.hero', { timeout: 8000 });
  const n = await p2.evaluate(() => import('./js/store.js').then((m) => m.S.workouts.length));
  assert.ok(n >= 104);
  await fresh.close();
});

await step('offline: app loads from the service worker cache', async () => {
  const off = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p3 = await off.newPage();
  await p3.goto(BASE);
  await p3.evaluate(() => navigator.serviceWorker.ready);
  await p3.waitForTimeout(800);
  await p3.reload();
  await p3.waitForTimeout(500);
  await off.setOffline(true);
  await p3.reload();
  await p3.waitForSelector('.onb', { timeout: 8000 });
  await off.close();
});

await step('mobile layout: no horizontal overflow on any screen (iPhone SE + 13)', async () => {
  for (const vw of [320, 390]) {
    await page.setViewportSize({ width: vw, height: 740 });
    for (const r of ['home', 'train', 'train?view=month', 'train?view=program', 'train?view=history', 'food', 'food?tab=plan', 'food?tab=grocery', 'food?tab=recipes', 'progress', 'progress?tab=training', 'progress?tab=body', 'progress?tab=milestones', 'tri', 'coach', 'settings', 'settings?tab=schedule', 'settings?tab=reminders', 'settings?tab=data']) {
      await go('#/' + r);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 1, `${r} @${vw}px overflows by ${over}px`);
      assert.ok(!(await page.$('.error-card')), `${r} shows an error`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
});

await step('coach answers with reasons and actions', async () => {
  await go('#/coach');
  await page.click('.chip-btn:has-text("Je ne prends pas de poids")');
  await settle();
  assert.ok((await page.innerText('.thread')).includes('Pourquoi'));
  await page.fill('input[name=q]', 'my knee hurts');
  await page.click('.coach-input button');
  await settle();
  assert.ok((await page.innerText('.thread')).includes('genou'));
});

await step('upgrade: an old plan (v1) is migrated to the leg/push/pull split, history kept', async () => {
  const done = (await db('workouts')).filter((w) => w.status === 'completed' || w.status === 'partial').map((w) => w.id).sort();
  await page.evaluate(() => new Promise((res, rej) => {
    const r = indexedDB.open('forme');
    r.onsuccess = () => {
      const tx = r.result.transaction(['meta', 'workouts'], 'readwrite');
      tx.objectStore('meta').put({ key: 'planVersion', value: 1 });
      tx.objectStore('workouts').put({ id: 'old1', date: '2027-01-20', time: '18:00', originalDate: '2027-01-20', originalTime: '18:00', kind: 'strA', sport: 'strength', phase: 3, week: 8, weekInPhase: 4, deload: true, variant: 'full', status: 'planned', history: [] });
      tx.oncomplete = () => { r.result.close(); res(); };
      tx.onerror = rej;
    };
  }));
  await page.reload();
  await page.waitForSelector('#view .page-head');
  const ws = await db('workouts');
  assert.ok(!ws.some((w) => w.id === 'old1'), 'old untouched future session replaced');
  assert.ok(ws.some((w) => w.kind === 'push') && ws.some((w) => w.kind === 'pull') && ws.some((w) => w.kind === 'legs'));
  const doneAfter = ws.filter((w) => w.status === 'completed' || w.status === 'partial').map((w) => w.id).sort();
  assert.deepEqual(doneAfter, done, 'completed history unchanged');
  const meta = await db('meta');
  assert.equal(meta.find((m) => m.key === 'planVersion').value, 2);
});

await step('English interface switch', async () => {
  await go('#/settings');
  await page.selectOption('select[name=lang]', 'en');
  await page.click('form[data-submit="profile-save"] button[type=submit]');
  await settle();
  await go('#/home');
  assert.ok((await page.innerText('#view')).includes('Today’s nutrition'));
});

await step('calendar export (.ics) contains workouts with alarms', async () => {
  await go('#/settings?tab=reminders');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('form[data-submit="reminders-save"] button[type=submit]')]);
  const ics = await readFile(await dl.path(), 'utf8');
  assert.ok(ics.includes('BEGIN:VEVENT') && ics.includes('BEGIN:VALARM'));
});

await page.screenshot({ path: 'tests/e2e/screens/final-home-en.png' });
await browser.close();
srv.kill();

for (const r of results) console.log(r.join('  '));
const uniq = [...new Set(errors)];
if (uniq.length) console.log('\nBrowser errors:\n' + uniq.join('\n'));
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} passed, ${uniq.length} browser errors`);
process.exit(failed || uniq.length ? 1 : 0);
