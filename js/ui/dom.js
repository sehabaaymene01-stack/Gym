// Minimal rendering helpers: auto-escaping tagged templates, delegated actions, sheets, toasts.
import { escapeHTML } from '../util.js';
import { tt } from '../i18n.js';

export class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s));

function esc(v) {
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(esc).join('');
  if (v === null || v === undefined || v === false) return '';
  return escapeHTML(String(v));
}
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += esc(vals[i]); });
  return new Safe(out);
}
// Pass a function as `a`/`b` when the template reads data that may be missing (lazy evaluation).
export const when = (cond, a, b = '') => { const v = cond ? a : b; return typeof v === 'function' ? v() : v; };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- Delegated actions ----------
const ACTIONS = {};
export function registerActions(map) { Object.assign(ACTIONS, map); }

async function run(name, el, ev) {
  const fn = ACTIONS[name];
  if (!fn) { console.warn('No action', name); return; }
  try {
    await fn(el, ev);
  } catch (e) {
    console.error(e);
    toast(tt('Erreur : ', 'Error: ') + (e?.message || e), 'error');
  }
}

export function installDelegation() {
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (el.tagName === 'A' || el.type === 'submit') ev.preventDefault();
    run(el.dataset.act, el, ev);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-change]');
    if (el) run(el.dataset.change, el, ev);
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-input]');
    if (el) run(el.dataset.input, el, ev);
  });
  document.addEventListener('submit', (ev) => {
    const f = ev.target.closest('form[data-submit]');
    if (!f) return;
    ev.preventDefault();
    run(f.dataset.submit, f, ev);
  });
}

// ---------- Sheets (bottom modals) ----------
const sheetStack = [];
export function openSheet(content, { title = '', onClose } = {}) {
  const root = document.getElementById('sheet-root');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-backdrop" data-sheet-close></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${escapeHTML(title)}">
      <div class="sheet-grip" aria-hidden="true"></div>
      <header class="sheet-head"><h2>${escapeHTML(title)}</h2>
        <button class="icon-btn" data-sheet-close aria-label="${tt('Fermer', 'Close')}">✕</button></header>
      <div class="sheet-body">${esc(content)}</div>
    </section>`;
  root.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  const close = () => {
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 220);
    const i = sheetStack.indexOf(close);
    if (i >= 0) sheetStack.splice(i, 1);
    onClose?.();
  };
  wrap.addEventListener('click', (ev) => { if (ev.target.closest('[data-sheet-close]')) close(); });
  sheetStack.push(close);
  return { el: wrap.querySelector('.sheet-body'), close, update: (c) => { wrap.querySelector('.sheet-body').innerHTML = esc(c); } };
}
export function closeSheet() { sheetStack[sheetStack.length - 1]?.(); }
export function closeAllSheets() { while (sheetStack.length) sheetStack[sheetStack.length - 1](); }

export function confirmSheet({ title, body, ok, cancel, danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const s = openSheet(html`<p class="sheet-text">${body}</p>
      <div class="btn-row">
        <button class="btn ghost" data-confirm="0">${cancel || tt('Annuler', 'Cancel')}</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-confirm="1">${ok || tt('Confirmer', 'Confirm')}</button>
      </div>`, { title, onClose: () => { if (!settled) resolve(false); } });
    s.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-confirm]');
      if (!b) return;
      settled = true;
      resolve(b.dataset.confirm === '1');
      s.close();
    });
  });
}

// ---------- Toast ----------
let toastTimer;
export function toast(msg, kind = 'ok') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
}

// ---------- Forms ----------
export function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') {
      if (el.dataset.multi !== undefined) { (o[el.name] ||= []); if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked;
    } else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value;
  }
  return o;
}

export function download(filename, content, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const file = new File([blob], filename, { type });
  // iPhone: the share sheet lets you save to Files / iCloud Drive.
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    return navigator.share({ files: [file], title: filename }).catch(() => fallback());
  }
  return fallback();
  function fallback() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return Promise.resolve();
  }
}
