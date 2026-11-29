import * as store from '../../store.js';
import { S } from '../../store.js';
import { html, when, registerActions, openSheet, closeSheet, closeAllSheets, toast, formData, confirmSheet, download, $ } from '../dom.js';
import { tt, L, fmtDate, fmtDateLong, fmtNum } from '../../i18n.js';
import { icon, segmented, bar, emptyState } from '../common.js';
import { today, addDays, uid, escapeHTML } from '../../util.js';
import { macrosOf, recipeMacros, recipeCost, costOf, addMacros, ZERO, remaining } from '../../logic/nutrition.js';
import { FOOD_CATEGORIES, SUBSTITUTES } from '../../data/foods.js';
import { SLOTS, SLOT_KIND } from '../../data/recipes.js';
import { setParam } from '../nav.js';
import { dayTotals, slotName, scaledDay, plannedMealsFor } from './home.js';

const r0 = (n) => fmtNum(n, 0);

export function render(params) {
  const tab = params.tab || 'today';
  return html`
  <header class="page-head"><div><div class="eyebrow">${tt('Alimentation algérienne abordable', 'Affordable Algerian food')}</div><h1>${tt('Nutrition', 'Nutrition')}</h1></div></header>
  ${segmented('tab', [['today', tt('Journal', 'Log')], ['plan', tt('Menus', 'Meal plan')], ['grocery', tt('Courses', 'Groceries')], ['recipes', tt('Recettes', 'Recipes')]], tab, 'food-tab')}
  ${tab === 'today' ? todayTab(params.d || today()) : tab === 'plan' ? planTab() : tab === 'grocery' ? groceryTab() : recipesTab()}`;
}

// ---------------- Journal ----------------
function todayTab(date) {
  const t = today();
  const tg = store.targets();
  const training = S.workouts.some((w) => w.date === date && w.status !== 'skipped');
  const kcalT = training ? tg.kcal : tg.restDay.kcal;
  const carbT = training ? tg.carbs : tg.restDay.carbs;
  const eaten = dayTotals(date);
  const left = remaining({ ...tg, kcal: kcalT, carbs: carbT }, eaten);
  const entries = store.entriesOn(date);
  const plan = scaledDay(date);
  return html`
  <div class="cal-nav">
    <button class="icon-btn" data-act="food-day" data-d="${addDays(date, -1)}" aria-label="${tt('Jour précédent', 'Previous day')}">${icon('chevL')}</button>
    <div class="center"><b>${date === t ? tt('Aujourd’hui', 'Today') : fmtDateLong(date)}</b><div class="small muted">${training ? tt('Jour d’entraînement', 'Training day') : tt('Jour de repos', 'Rest day')}</div></div>
    <button class="icon-btn" data-act="food-day" data-d="${addDays(date, 1)}" aria-label="${tt('Jour suivant', 'Next day')}">${icon('chevR')}</button>
  </div>
  <section class="card">
    <div class="macro-grid">
      ${macro(tt('Calories', 'Calories'), eaten.kcal, kcalT, 'kcal', 'kcal')}
      ${macro(tt('Protéines', 'Protein'), eaten.p, tg.protein, 'g', 'protein')}
      ${macro(tt('Glucides', 'Carbs'), eaten.c, carbT, 'g', 'carbs')}
      ${macro(tt('Lipides', 'Fat'), eaten.f, tg.fat, 'g', 'fat')}
      ${macro(tt('Fibres', 'Fiber'), eaten.fib, tg.fiber, 'g', 'fiber')}
    </div>
    ${when(left.kcal > 150 || left.p > 10, html`<p class="small">${tt('Reste', 'Left')} : <b>${r0(Math.max(0, left.kcal))} kcal</b>, <b>${r0(Math.max(0, left.p))} g ${tt('protéines', 'protein')}</b>. ${fillSuggestion(left)}</p>`,
      when(eaten.kcal > 0, html`<p class="small">${tt('Objectif atteint pour aujourd’hui.', 'Target reached for today.')}</p>`))}
    <p class="tiny muted">${tt('Valeurs estimées (tables de référence) — ce ne sont pas des mesures exactes.', 'Estimated values (reference tables) — not exact measurements.')}</p>
    <div class="row gap wrap">
      <button class="btn small" data-act="log-plan-day" data-d="${date}">${tt('Ajouter le menu prévu', 'Log the planned menu')}</button>
      <button class="btn small ghost" data-act="copy-yesterday" data-d="${date}">${tt('Copier la veille', 'Copy yesterday')}</button>
    </div>
  </section>
  ${SLOTS.map((slot) => {
    const list = entries.filter((e) => e.slot === slot);
    const tot = list.reduce((a, e) => addMacros(a, e.macros || ZERO), { ...ZERO });
    const planned = plan.find((p) => p.slot === slot);
    const pr = planned && store.recipe(planned.recipe);
    return html`<section class="card meal">
      <div class="row between"><h3>${slotName(slot)}</h3><span class="small muted">${r0(tot.kcal)} kcal · ${r0(tot.p)} g P</span></div>
      ${list.map((e) => entryRow(e))}
      ${when(!list.length && pr, html`<div class="planned-hint small muted">${tt('Prévu', 'Planned')} : ${L(pr?.n)} (×${planned?.servings})</div>`)}
      <button class="btn small ghost block" data-act="add-food" data-slot="${slot}" data-d="${date}">${icon('plus')} ${tt('Ajouter', 'Add')}</button>
    </section>`;
  })}
  <div class="row gap wrap center-btn"><button class="btn small" data-act="custom-food">${tt('Créer un aliment', 'Create a food')}</button>
  <button class="btn small" data-act="custom-recipe">${tt('Créer une recette', 'Create a recipe')}</button></div>`;
}

function macro(label, v, target, unit, cls) {
  return html`<div class="macro"><div class="row between"><span>${label}</span><b>${r0(v)}<small>/${r0(target)} ${unit}</small></b></div>${bar(v, target, cls)}</div>`;
}

function fillSuggestion(left) {
  if (left.p > 25) return tt('Idée : une boîte de thon ou de sardines + pain, ou 3 œufs.', 'Idea: a can of tuna or sardines + bread, or 3 eggs.');
  if (left.kcal > 500) return tt('Idée : le shake maison (lait, avoine, banane, cacahuètes) ≈ 700 kcal.', 'Idea: the homemade shake (milk, oats, banana, peanuts) ≈ 700 kcal.');
  if (left.kcal > 200) return tt('Idée : yaourt + 4 dattes + poignée de cacahuètes.', 'Idea: yogurt + 4 dates + a handful of peanuts.');
  return '';
}

function entryRow(e) {
  const qty = e.kind === 'recipe' ? `× ${e.servings}` : `${r0(e.grams)} g`;
  return html`<div class="entry"><div class="grow"><div>${L(e.name)}</div><div class="small muted">${qty} · ${r0(e.macros.kcal)} kcal · P ${r0(e.macros.p)} · G ${r0(e.macros.c)} · L ${r0(e.macros.f)}</div>
    ${when(e.photo, html`<img class="entry-photo" src="${e.photo}" alt="">`)}</div>
    <button class="icon-btn" data-act="del-entry" data-id="${e.id}" aria-label="${tt('Supprimer', 'Delete')}">${icon('trash')}</button></div>`;
}

// ---------- Add food flow ----------
function openAdd(slot, date) {
  const s = openSheet(html`<div class="stack">
    <input class="search" type="search" placeholder="${tt('Rechercher (ex. lentilles, œuf, chorba)…', 'Search (e.g. lentils, egg, chorba)…')}" data-input="food-search" data-slot="${slot}" data-d="${date}" autofocus>
    <div id="food-results" class="list">${results('', slot, date)}</div>
  </div>`, { title: `${tt('Ajouter', 'Add')} — ${slotName(slot)}` });
  setTimeout(() => s.el.querySelector('input')?.focus(), 250);
}

const norm = (x) => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function results(q, slot, date) {
  const n = norm(q);
  const favs = new Set(store.meta('favorites', []));
  const recipes = store.allRecipes().filter((r) => !n || norm(r.n.fr + ' ' + r.n.en).includes(n));
  const foods = store.allFoods().filter((f) => !n || norm(f.n.fr + ' ' + f.n.en).includes(n));
  const kind = SLOT_KIND[slot];
  recipes.sort((a, b) => (favs.has(b.id) - favs.has(a.id)) || ((b.slot === kind) - (a.slot === kind)));
  const rec = recipes.slice(0, n ? 20 : 8);
  const fd = foods.slice(0, n ? 30 : 12);
  return html`${when(rec.length, html`<div class="list-label">${tt('Repas', 'Meals')}</div>`)}
    ${rec.map((r) => { const m = recipeMacros(r, store.food); return html`<button class="li" data-act="pick-recipe" data-id="${r.id}" data-slot="${slot}" data-d="${date}">
      <span class="grow">${favs.has(r.id) ? '★ ' : ''}${L(r.n)}</span><span class="small muted">${r0(m.kcal)} kcal · ${r0(m.p)} g P</span></button>`; })}
    ${when(fd.length, html`<div class="list-label">${tt('Aliments', 'Foods')} (${tt('pour 100 g', 'per 100 g')})</div>`)}
    ${fd.map((f) => html`<button class="li" data-act="pick-food" data-id="${f.id}" data-slot="${slot}" data-d="${date}">
      <span class="grow">${L(f.n)}</span><span class="small muted">${r0(f.per100.kcal)} kcal · ${fmtNum(f.per100.p, 1)} g P</span></button>`)}
    ${when(!rec.length && !fd.length, html`<p class="muted">${tt('Introuvable.', 'Not found.')} <button class="btn tiny" data-act="custom-food">${tt('Créer cet aliment', 'Create this food')}</button></p>`)}`;
}

function openQty(foodId, slot, date) {
  const f = store.food(foodId);
  const unitG = f.unit?.g || 100;
  const s = openSheet(html`<form data-submit="save-food-entry" data-id="${f.id}" data-slot="${slot}" data-d="${date}" class="stack">
    <div class="h3">${L(f.n)}</div>
    <div class="grid2">
      <label class="field"><span>${tt('Quantité (g)', 'Amount (g)')}</span><input type="number" inputmode="decimal" name="grams" min="1" step="any" value="${unitG}" data-input="qty-preview" data-id="${f.id}" required></label>
      <label class="field"><span>${tt('ou unités', 'or units')} (${L({ fr: f.unit?.fr || '100 g', en: f.unit?.en || '100 g' })})</span><input type="number" inputmode="decimal" name="units" min="0" step="any" value="1" data-input="unit-sync" data-g="${unitG}"></label>
    </div>
    <div id="qty-preview" class="preview">${preview(f, unitG)}</div>
    <label class="field"><span>${icon('camera')} ${tt('Photo (optionnel, pour mémoire)', 'Photo (optional, for reference)')}</span><input type="file" accept="image/*" capture="environment" name="photo"></label>
    <p class="tiny muted">${tt('La photo est seulement enregistrée avec le repas : l’app n’estime pas les calories à partir d’une photo.', 'The photo is only stored with the meal: the app does not estimate calories from photos.')}</p>
    <button class="btn primary block" type="submit">${tt('Ajouter', 'Add')}</button>
  </form>`, { title: tt('Quantité', 'Amount') });
  void s;
}
function preview(f, g) {
  const m = macrosOf(f, g);
  const c = costOf(f, g);
  return html`<b>${r0(m.kcal)} kcal</b> · P ${fmtNum(m.p, 1)} g · G ${fmtNum(m.c, 1)} g · L ${fmtNum(m.f, 1)} g${c !== null ? html` · ≈ ${r0(c)} DA` : ''}`;
}

function openRecipeQty(id, slot, date) {
  const r = store.recipe(id);
  openSheet(html`<form data-submit="save-recipe-entry" data-id="${id}" data-slot="${slot}" data-d="${date}" class="stack">
    <div class="h3">${L(r.n)}</div>
    <label class="field"><span>${tt('Portions', 'Servings')}</span><input type="number" inputmode="decimal" name="servings" min="0.25" max="4" step="0.25" value="1" data-input="recipe-preview" data-id="${id}" required></label>
    <div id="qty-preview" class="preview">${recipePreview(r, 1)}</div>
    <label class="field"><span>${icon('camera')} ${tt('Photo (optionnel)', 'Photo (optional)')}</span><input type="file" accept="image/*" capture="environment" name="photo"></label>
    <button class="btn primary block" type="submit">${tt('Ajouter', 'Add')}</button>
    <button class="btn ghost block" type="button" data-act="recipe-detail" data-id="${id}">${tt('Voir la recette', 'View recipe')}</button>
  </form>`, { title: tt('Portions', 'Servings') });
}
function recipePreview(r, sv) {
  const m = recipeMacros(r, store.food, sv);
  const c = recipeCost(r, store.food, sv);
  return html`<b>${r0(m.kcal)} kcal</b> · P ${r0(m.p)} g · G ${r0(m.c)} g · L ${r0(m.f)} g${c !== null ? html` · ≈ ${r0(c)} DA` : ''}`;
}

async function readPhoto(form) {
  const file = form.elements.photo?.files?.[0];
  if (!file) return null;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return null;
  const scale = Math.min(1, 640 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

// ---------- Custom food / recipe ----------
function openCustomFood() {
  openSheet(html`<form data-submit="save-custom-food" class="stack">
    <label class="field"><span>${tt('Nom', 'Name')}</span><input name="name" required maxlength="60"></label>
    <p class="small muted">${tt('Valeurs pour 100 g (voir l’étiquette). Si vous ne savez pas, choisissez un aliment proche dans la liste.', 'Values per 100 g (see the label). If unsure, pick a similar food from the list.')}</p>
    <div class="grid2">
      <label class="field"><span>kcal</span><input type="number" inputmode="decimal" name="kcal" min="0" max="900" step="1" required></label>
      <label class="field"><span>${tt('Protéines (g)', 'Protein (g)')}</span><input type="number" inputmode="decimal" name="p" min="0" max="100" step="0.1" required></label>
      <label class="field"><span>${tt('Glucides (g)', 'Carbs (g)')}</span><input type="number" inputmode="decimal" name="c" min="0" max="100" step="0.1" required></label>
      <label class="field"><span>${tt('Lipides (g)', 'Fat (g)')}</span><input type="number" inputmode="decimal" name="f" min="0" max="100" step="0.1" required></label>
      <label class="field"><span>${tt('Fibres (g)', 'Fiber (g)')}</span><input type="number" inputmode="decimal" name="fib" min="0" max="100" step="0.1" value="0"></label>
      <label class="field"><span>${tt('Portion type (g)', 'Typical portion (g)')}</span><input type="number" inputmode="decimal" name="unitG" min="1" value="100"></label>
      <label class="field"><span>${tt('Prix (DA/kg, optionnel)', 'Price (DZD/kg, optional)')}</span><input type="number" inputmode="decimal" name="price" min="0"></label>
    </div>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button></form>`, { title: tt('Nouvel aliment', 'New food') });
}

function openCustomRecipe() {
  const ingredients = [];
  const s = openSheet(html`<form data-submit="save-custom-recipe" class="stack" id="recipe-form">
    <label class="field"><span>${tt('Nom', 'Name')}</span><input name="name" required maxlength="60"></label>
    <label class="field"><span>${tt('Type', 'Type')}</span><select name="slot"><option value="breakfast">${tt('Petit-déjeuner', 'Breakfast')}</option><option value="main" selected>${tt('Plat', 'Main meal')}</option><option value="snack">${tt('Collation', 'Snack')}</option></select></label>
    <div class="list-label">${tt('Ingrédients (pour 1 portion)', 'Ingredients (per serving)')}</div>
    <div id="ing-list" class="stack"></div>
    <input class="search" type="search" placeholder="${tt('Ajouter un ingrédient…', 'Add an ingredient…')}" data-input="ing-search">
    <div id="ing-results" class="list"></div>
    <label class="field"><span>${tt('Préparation', 'Preparation')}</span><textarea name="steps" rows="3"></textarea></label>
    <div id="ing-total" class="preview"></div>
    <button class="btn primary block" type="submit">${tt('Enregistrer la recette', 'Save recipe')}</button></form>`, { title: tt('Nouvelle recette', 'New recipe') });
  s.el.querySelector('form')._ingredients = ingredients;
}
function drawIngredients(form) {
  const list = form.querySelector('#ing-list');
  const ing = form._ingredients;
  list.innerHTML = String(html`${ing.map((x, i) => html`<div class="entry"><span class="grow">${L(store.food(x.f).n)}</span>
    <input class="mini-in" type="number" inputmode="decimal" min="1" value="${x.g}" data-input="ing-g" data-i="${i}"> g
    <button type="button" class="icon-btn" data-act="ing-del" data-i="${i}">${icon('trash')}</button></div>`)}`);
  const m = recipeMacros({ ingredients: ing }, store.food);
  form.querySelector('#ing-total').innerHTML = String(html`<b>${r0(m.kcal)} kcal</b> · P ${r0(m.p)} g · G ${r0(m.c)} g · L ${r0(m.f)} g`);
}

// ---------------- Meal plan ----------------
function planTab() {
  const plan = store.meta('mealPlan');
  const tg = store.targets();
  const t = today();
  const names = [tt('Lundi', 'Monday'), tt('Mardi', 'Tuesday'), tt('Mercredi', 'Wednesday'), tt('Jeudi', 'Thursday'), tt('Vendredi', 'Friday'), tt('Samedi', 'Saturday'), tt('Dimanche', 'Sunday')];
  const todayIdx = (new Date().getDay() + 6) % 7;
  return html`
  <section class="card">
    <div class="row between"><div><b>${tt('Objectif', 'Target')}</b> : ${tg.kcal} kcal · ${tg.protein} g P · ${tg.carbs} g G · ${tg.fat} g L</div></div>
    <label class="check-line"><input type="checkbox" data-change="plan-autoscale" ${plan.autoScale ? 'checked' : ''}> ${tt('Ajuster les portions automatiquement à mon objectif (jour d’entraînement / repos)', 'Scale portions automatically to my target (training / rest day)')}</label>
    <p class="tiny muted">${tt('Le menu se répète chaque semaine. Remplacez un repas ou changez les portions librement.', 'The plan repeats weekly. Replace any meal or change portions freely.')}</p>
    <button class="btn small ghost" data-act="plan-reset">${tt('Revenir au menu par défaut', 'Reset to default plan')}</button>
  </section>
  ${plan.days.map((day, di) => {
    const dateForDay = addDays(t, (di - todayIdx + 7) % 7);
    const scaled = plan.autoScale ? scaledDay(dateForDay) : day;
    const tot = scaled.reduce((a, s) => { const r = store.recipe(s.recipe); return r ? addMacros(a, recipeMacros(r, store.food, s.servings)) : a; }, { ...ZERO });
    const cost = scaled.reduce((a, s) => { const r = store.recipe(s.recipe); const c = r ? recipeCost(r, store.food, s.servings) : 0; return a + (c || 0); }, 0);
    return html`<details class="card plan-day" ${di === todayIdx ? 'open' : ''}><summary><div class="row between"><h3>${names[di]}${di === todayIdx ? ' · ' + tt('aujourd’hui', 'today') : ''}</h3>
      <span class="small muted">${r0(tot.kcal)} kcal · ${r0(tot.p)} g P · ≈ ${r0(cost)} DA</span></div></summary>
      ${scaled.map((s, si) => { const r = store.recipe(s.recipe); if (!r) return ''; const m = recipeMacros(r, store.food, s.servings); return html`<div class="plan-row">
        <div class="grow"><div class="small muted">${slotName(s.slot)}</div><button class="link-btn" data-act="recipe-detail" data-id="${r.id}" data-sv="${s.servings}">${L(r.n)}</button>
          <div class="small muted">× ${s.servings} · ${r0(m.kcal)} kcal · ${r0(m.p)} g P</div></div>
        <div class="col">${when(!plan.autoScale, html`<div class="row"><button class="btn tiny ghost" data-act="plan-sv" data-di="${di}" data-si="${si}" data-d="-0.25" aria-label="−">−</button><button class="btn tiny ghost" data-act="plan-sv" data-di="${di}" data-si="${si}" data-d="0.25" aria-label="+">+</button></div>`)}
        <button class="btn tiny" data-act="plan-replace" data-di="${di}" data-si="${si}">${tt('Remplacer', 'Replace')}</button></div></div>`; })}
    </details>`;
  })}`;
}

function openReplace(di, si) {
  const plan = store.meta('mealPlan');
  const cur = plan.days[di][si];
  const kind = SLOT_KIND[cur.slot];
  const list = store.allRecipes().filter((r) => r.slot === kind).map((r) => ({ r, m: recipeMacros(r, store.food), c: recipeCost(r, store.food) }))
    .sort((a, b) => (a.c ?? 9e9) - (b.c ?? 9e9));
  openSheet(html`<div class="list">${list.map(({ r, m, c }) => html`<button class="li ${r.id === cur.recipe ? 'on' : ''}" data-act="plan-set" data-di="${di}" data-si="${si}" data-id="${r.id}">
    <span class="grow">${L(r.n)}</span><span class="small muted">${r0(m.kcal)} kcal · ${r0(m.p)} g P${c !== null ? ` · ≈ ${r0(c)} DA` : ''}</span></button>`)}</div>
    <p class="tiny muted">${tt('Triés du moins cher au plus cher (estimation).', 'Sorted from cheapest to most expensive (estimate).')}</p>`, { title: tt('Remplacer le repas', 'Replace meal') });
}

function openRecipeDetail(id, sv = 1) {
  const r = store.recipe(id);
  const favs = new Set(store.meta('favorites', []));
  const m = recipeMacros(r, store.food, sv);
  const c = recipeCost(r, store.food, sv);
  openSheet(html`<div class="stack">
    <div class="row between"><span class="small muted">× ${sv} ${tt('portion(s)', 'serving(s)')}</span>
      <button class="btn small ${favs.has(id) ? 'primary' : ''}" data-act="fav" data-id="${id}">${icon('star')} ${favs.has(id) ? tt('Favori', 'Favorite') : tt('Ajouter aux favoris', 'Add to favorites')}</button></div>
    <div class="preview"><b>${r0(m.kcal)} kcal</b> · P ${r0(m.p)} g · G ${r0(m.c)} g · L ${r0(m.f)} g · ${tt('fibres', 'fiber')} ${r0(m.fib)} g${c !== null ? html` · ≈ ${r0(c)} DA` : ''}</div>
    <h4>${tt('Ingrédients', 'Ingredients')}</h4>
    <ul class="ing">${r.ingredients.map((i) => { const f = store.food(i.f); const subs = SUBSTITUTES[i.f]; return html`<li><b>${r0(i.g * sv)} g</b> ${L(f?.n)}${f?.unit && i.g * sv >= f.unit.g * 0.75 ? html` <span class="muted small">(≈ ${fmtNum((i.g * sv) / f.unit.g, 1)} × ${L({ fr: f.unit.fr, en: f.unit.en })})</span>` : ''}
      ${when(subs, html`<div class="tiny muted">${tt('Moins cher / remplaçable par', 'Cheaper / swap with')} : ${(subs || []).map((x) => L(store.food(x)?.n)).join(', ')}</div>`)}</li>`; })}</ul>
    <h4>${tt('Préparation', 'Preparation')}</h4><p>${L(r.steps)}</p>
    <p class="tiny muted">${tt('Poids crus / secs. Épices, sel, citron et harissa non comptés (négligeables). Prix = estimation indicative, modifiable dans Courses.', 'Raw / dry weights. Spices, salt, lemon and harissa not counted (negligible). Prices are rough estimates, editable in Groceries.')}</p>
  </div>`, { title: L(r.n) });
}

// ---------------- Groceries ----------------
export function groceryList() {
  const plan = store.meta('mealPlan');
  const t = today();
  const todayIdx = (new Date().getDay() + 6) % 7;
  const totals = {};
  plan.days.forEach((day, di) => {
    const date = addDays(t, (di - todayIdx + 7) % 7);
    const scaled = plan.autoScale ? scaledDay(date) : day;
    for (const s of scaled) {
      const r = store.recipe(s.recipe);
      if (!r) continue;
      for (const i of r.ingredients) totals[i.f] = (totals[i.f] || 0) + i.g * s.servings;
    }
  });
  return Object.entries(totals).map(([id, g]) => ({ food: store.food(id), g })).filter((x) => x.food);
}

function groceryTab() {
  const items = groceryList();
  const checked = new Set(store.meta('groceryChecked', []));
  const byCat = {};
  for (const it of items) (byCat[it.food.cat] ||= []).push(it);
  const total = items.reduce((a, it) => a + (costOf(it.food, it.g) || 0), 0);
  const fmtQty = (it) => {
    if (it.food.price?.per === 'unit' && it.food.unit) return `${Math.ceil(it.g / it.food.unit.g)} × ${L({ fr: it.food.unit.fr, en: it.food.unit.en })}`;
    if (['milk_sachet', 'milk_whole', 'lben', 'raib', 'olive_oil', 'sunflower_oil'].includes(it.food.id)) return `${fmtNum(it.g / 1000, 1)} L`;
    return it.g >= 1000 ? `${fmtNum(it.g / 1000, 1)} kg` : `${Math.ceil(it.g / 50) * 50} g`;
  };
  return html`
  <section class="card"><div class="row between"><div><b>${tt('Semaine complète', 'Whole week')}</b><div class="small muted">${items.length} ${tt('articles', 'items')} · ${tt('budget estimé', 'estimated budget')} ≈ <b>${r0(total)} DA</b></div></div>
    <button class="btn small" data-act="grocery-share">${tt('Partager', 'Share')}</button></div>
    <p class="tiny muted">${tt('Calculé à partir de votre menu (portions ajustées). Touchez un prix pour le corriger selon votre marché.', 'Computed from your plan (scaled portions). Tap a price to correct it for your market.')}</p>
    <button class="btn small ghost" data-act="grocery-clear">${tt('Tout décocher', 'Uncheck all')}</button></section>
  ${Object.entries(byCat).map(([cat, list]) => html`<section class="card"><h3>${L(FOOD_CATEGORIES[cat])}</h3>
    ${list.sort((a, b) => L(a.food.n).localeCompare(L(b.food.n))).map((it) => html`<div class="gro ${checked.has(it.food.id) ? 'done' : ''}">
      <label class="check-line grow"><input type="checkbox" data-change="grocery-check" data-id="${it.food.id}" ${checked.has(it.food.id) ? 'checked' : ''}><span>${L(it.food.n)} <span class="muted">— ${fmtQty(it)}</span></span></label>
      <button class="link-btn small" data-act="price-edit" data-id="${it.food.id}">${costOf(it.food, it.g) !== null ? `≈ ${r0(costOf(it.food, it.g))} DA` : tt('prix ?', 'price?')}</button></div>`)}</section>`)}`;
}

function openPriceEdit(id) {
  const f = store.food(id);
  const per = { kg: tt('le kg', 'per kg'), L: tt('le litre', 'per litre'), unit: tt('l’unité', 'per unit') }[f.price?.per || 'kg'];
  openSheet(html`<form data-submit="price-save" data-id="${id}" class="stack">
    <label class="field"><span>${L(f.n)} — DA ${per}</span><input type="number" inputmode="decimal" name="v" min="0" value="${f.price?.v || ''}" required></label>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button></form>`, { title: tt('Prix local', 'Local price') });
}

// ---------------- Recipes ----------------
function recipesTab() {
  const favs = new Set(store.meta('favorites', []));
  const groups = [['breakfast', tt('Petits-déjeuners', 'Breakfasts')], ['main', tt('Plats', 'Main meals')], ['snack', tt('Collations', 'Snacks')]];
  return html`<div class="row gap wrap"><button class="btn small" data-act="custom-recipe">${icon('plus')} ${tt('Créer une recette', 'Create a recipe')}</button>
    <button class="btn small" data-act="custom-food">${icon('plus')} ${tt('Créer un aliment', 'Create a food')}</button></div>
  ${groups.map(([k, label]) => html`<section class="card"><h3>${label}</h3><div class="list">
    ${store.allRecipes().filter((r) => r.slot === k).map((r) => { const m = recipeMacros(r, store.food); const c = recipeCost(r, store.food); return html`<button class="li" data-act="recipe-detail" data-id="${r.id}">
      <span class="grow">${favs.has(r.id) ? '★ ' : ''}${L(r.n)}${r.custom ? html` <span class="pill">${tt('perso', 'mine')}</span>` : ''}</span><span class="small muted">${r0(m.kcal)} kcal · ${r0(m.p)} g P${c !== null ? ` · ${r0(c)} DA` : ''}</span></button>`; })}
  </div></section>`)}
  ${when(S.foods.length, html`<section class="card"><h3>${tt('Mes aliments', 'My foods')}</h3>${S.foods.map((f) => html`<div class="entry"><span class="grow">${L(f.n)} <span class="small muted">${r0(f.per100.kcal)} kcal/100 g</span></span>
    <button class="icon-btn" data-act="del-custom-food" data-id="${f.id}" aria-label="${tt('Supprimer', 'Delete')}">${icon('trash')}</button></div>`)}</section>`)}`;
}

// ---------------- Actions ----------------
async function savePlan(mut) {
  const plan = JSON.parse(JSON.stringify(store.meta('mealPlan')));
  mut(plan);
  await store.setMeta('mealPlan', plan);
}

registerActions({
  'food-tab': (el) => setParam('tab', el.dataset.value),
  'food-day': (el) => setParam('d', el.dataset.d),
  'add-food': (el) => openAdd(el.dataset.slot, el.dataset.d),
  'food-search': (el) => { $('#food-results').innerHTML = String(results(el.value, el.dataset.slot, el.dataset.d)); },
  'pick-food': (el) => openQty(el.dataset.id, el.dataset.slot, el.dataset.d),
  'pick-recipe': (el) => openRecipeQty(el.dataset.id, el.dataset.slot, el.dataset.d),
  'qty-preview': (el) => { const f = store.food(el.dataset.id); const g = Number(el.value) || 0; $('#qty-preview').innerHTML = String(preview(f, g)); const u = el.form.elements.units; u.value = Math.round((g / Number(u.dataset.g)) * 10) / 10; },
  'unit-sync': (el) => { const g = el.form.elements.grams; g.value = Math.round(Number(el.value) * Number(el.dataset.g)); g.dispatchEvent(new Event('input', { bubbles: true })); },
  'recipe-preview': (el) => { $('#qty-preview').innerHTML = String(recipePreview(store.recipe(el.dataset.id), Number(el.value) || 0)); },
  'save-food-entry': async (form) => {
    const f = store.food(form.dataset.id);
    const g = Number(formData(form).grams);
    if (!(g > 0 && g < 5000)) { toast(tt('Quantité invalide', 'Invalid amount'), 'error'); return; }
    const photo = await readPhoto(form);
    await store.addFoodEntries([{ date: form.dataset.d, slot: form.dataset.slot, kind: 'food', ref: f.id, name: f.n, grams: g, macros: macrosOf(f, g), photo }]);
    closeAllSheets(); toast(tt('Ajouté', 'Added'));
  },
  'save-recipe-entry': async (form) => {
    const r = store.recipe(form.dataset.id);
    const sv = Number(formData(form).servings);
    if (!(sv > 0 && sv <= 4)) { toast(tt('Portions invalides', 'Invalid servings'), 'error'); return; }
    const photo = await readPhoto(form);
    await store.addFoodEntries([{ date: form.dataset.d, slot: form.dataset.slot, kind: 'recipe', ref: r.id, name: r.n, servings: sv, macros: recipeMacros(r, store.food, sv), photo }]);
    closeAllSheets(); toast(tt('Ajouté', 'Added'));
  },
  'del-entry': async (el) => {
    const ok = await confirmSheet({ title: tt('Supprimer cet aliment ?', 'Delete this item?'), body: tt('Il sera retiré du journal de ce jour.', 'It will be removed from this day’s log.'), ok: tt('Supprimer', 'Delete'), danger: true });
    if (ok) await store.deleteFoodEntry(el.dataset.id);
  },
  'copy-yesterday': async (el) => {
    const n = await store.copyDay(addDays(el.dataset.d, -1), el.dataset.d);
    toast(n ? tt(`${n} élément(s) copié(s)`, `${n} item(s) copied`) : tt('Rien à copier hier', 'Nothing to copy from yesterday'));
  },
  'log-plan-day': async (el) => {
    const date = el.dataset.d;
    const logged = new Set(store.entriesOn(date).map((e) => e.slot));
    const todo = scaledDay(date).filter((s) => !logged.has(s.slot));
    if (!todo.length) { toast(tt('Tous les repas sont déjà notés', 'All meals already logged')); return; }
    await store.addFoodEntries(todo.map((s) => { const r = store.recipe(s.recipe); return { date, slot: s.slot, kind: 'recipe', ref: r.id, name: r.n, servings: s.servings, macros: recipeMacros(r, store.food, s.servings) }; }));
    toast(tt(`${todo.length} repas ajoutés`, `${todo.length} meals logged`));
  },
  'custom-food': () => openCustomFood(),
  'save-custom-food': async (form) => {
    const d = formData(form);
    const num = (k) => Number(String(d[k] || 0).replace(',', '.'));
    const f = { id: uid('cf'), custom: true, cat: 'custom', n: { fr: d.name.trim(), en: d.name.trim() }, per100: { kcal: num('kcal'), p: num('p'), c: num('c'), f: num('f'), fib: num('fib') }, unit: { g: num('unitG') || 100, fr: `${num('unitG') || 100} g`, en: `${num('unitG') || 100} g` }, price: d.price ? { v: num('price'), per: 'kg' } : null };
    const est = f.per100.p * 4 + f.per100.c * 4 + f.per100.f * 9;
    if (f.per100.kcal && Math.abs(est - f.per100.kcal) > Math.max(40, f.per100.kcal * 0.35)) {
      const ok = await confirmSheet({ title: tt('Valeurs incohérentes ?', 'Values inconsistent?'), body: tt(`Les macros donnent ≈ ${Math.round(est)} kcal, vous avez saisi ${f.per100.kcal}. Enregistrer quand même ?`, `Macros give ≈ ${Math.round(est)} kcal, you entered ${f.per100.kcal}. Save anyway?`), ok: tt('Enregistrer', 'Save') });
      if (!ok) return;
    }
    await store.commit([{ store: 'foods', put: f }]);
    closeSheet(); toast(tt('Aliment créé', 'Food created'));
  },
  'del-custom-food': async (el) => {
    const ok = await confirmSheet({ title: tt('Supprimer cet aliment ?', 'Delete this food?'), body: tt('Les repas déjà enregistrés gardent leurs valeurs.', 'Meals already logged keep their values.'), ok: tt('Supprimer', 'Delete'), danger: true });
    if (ok) await store.commit([{ store: 'foods', del: el.dataset.id }]);
  },
  'custom-recipe': () => openCustomRecipe(),
  'ing-search': (el) => {
    const n = norm(el.value);
    const box = el.form.querySelector('#ing-results');
    if (!n) { box.innerHTML = ''; return; }
    box.innerHTML = String(html`${store.allFoods().filter((f) => norm(f.n.fr + ' ' + f.n.en).includes(n)).slice(0, 8).map((f) => html`<button type="button" class="li" data-act="ing-add" data-id="${f.id}">${L(f.n)}</button>`)}`);
  },
  'ing-add': (el) => {
    const form = el.closest('form');
    const f = store.food(el.dataset.id);
    form._ingredients.push({ f: f.id, g: f.unit?.g || 100 });
    form.querySelector('#ing-results').innerHTML = '';
    form.querySelector('[data-input="ing-search"]').value = '';
    drawIngredients(form);
  },
  'ing-g': (el) => { const form = el.closest('form'); form._ingredients[Number(el.dataset.i)].g = Number(el.value) || 0; const m = recipeMacros({ ingredients: form._ingredients }, store.food); form.querySelector('#ing-total').innerHTML = String(html`<b>${r0(m.kcal)} kcal</b> · P ${r0(m.p)} g`); },
  'ing-del': (el) => { const form = el.closest('form'); form._ingredients.splice(Number(el.dataset.i), 1); drawIngredients(form); },
  'save-custom-recipe': async (form) => {
    const d = formData(form);
    if (!form._ingredients.length) { toast(tt('Ajoutez au moins un ingrédient', 'Add at least one ingredient'), 'error'); return; }
    const r = { id: uid('cr'), custom: true, slot: d.slot, n: { fr: d.name.trim(), en: d.name.trim() }, ingredients: form._ingredients.filter((x) => x.g > 0), steps: { fr: d.steps || '', en: d.steps || '' }, tags: [] };
    await store.commit([{ store: 'recipes', put: r }]);
    closeSheet(); toast(tt('Recette enregistrée', 'Recipe saved'));
  },
  'recipe-detail': (el) => openRecipeDetail(el.dataset.id, Number(el.dataset.sv) || 1),
  fav: async (el) => {
    const set = new Set(store.meta('favorites', []));
    if (set.has(el.dataset.id)) set.delete(el.dataset.id); else set.add(el.dataset.id);
    await store.setMeta('favorites', [...set]);
    closeSheet();
    toast(set.has(el.dataset.id) ? tt('Ajouté aux favoris', 'Added to favorites') : tt('Retiré des favoris', 'Removed from favorites'));
  },
  'plan-autoscale': (el) => savePlan((p) => { p.autoScale = el.checked; }),
  'plan-sv': (el) => savePlan((p) => { const s = p.days[el.dataset.di][el.dataset.si]; s.servings = Math.min(3, Math.max(0.25, Math.round((s.servings + Number(el.dataset.d)) * 4) / 4)); }),
  'plan-replace': (el) => openReplace(Number(el.dataset.di), Number(el.dataset.si)),
  'plan-set': async (el) => { await savePlan((p) => { p.days[el.dataset.di][el.dataset.si].recipe = el.dataset.id; }); closeSheet(); toast(tt('Repas remplacé', 'Meal replaced')); },
  'plan-reset': async () => {
    const ok = await confirmSheet({ title: tt('Réinitialiser le menu ?', 'Reset the meal plan?'), body: tt('Le menu de 7 jours par défaut remplacera vos modifications.', 'The default 7-day plan will replace your changes.'), ok: tt('Réinitialiser', 'Reset') });
    if (ok) await store.setMeta('mealPlan', store.defaultMealPlan());
  },
  'grocery-check': async (el) => {
    const set = new Set(store.meta('groceryChecked', []));
    if (el.checked) set.add(el.dataset.id); else set.delete(el.dataset.id);
    await store.setMeta('groceryChecked', [...set]);
  },
  'grocery-clear': () => store.setMeta('groceryChecked', []),
  'price-edit': (el) => openPriceEdit(el.dataset.id),
  'price-save': async (form) => {
    const id = form.dataset.id;
    const v = Number(formData(form).v);
    const f = store.food(id);
    if (f.custom) await store.commit([{ store: 'foods', put: { ...f, price: { v, per: f.price?.per || 'kg' } } }]);
    else await store.setMeta('prices', { ...(store.meta('prices', {})), [id]: v });
    closeSheet(); toast(tt('Prix mis à jour', 'Price updated'));
  },
  'grocery-share': async () => {
    const items = groceryList();
    const text = [tt('Liste de courses (semaine)', 'Grocery list (week)'), ...items.map((it) => `- ${L(it.food.n)} : ${Math.ceil(it.g / 50) * 50} g`)].join('\n');
    if (navigator.share) { try { await navigator.share({ text }); return; } catch { /* cancelled */ } }
    await navigator.clipboard?.writeText(text).catch(() => {});
    download('courses.txt', text, 'text/plain');
  },
});

export { escapeHTML, fmtDate, plannedMealsFor };
