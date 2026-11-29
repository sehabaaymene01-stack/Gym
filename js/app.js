// Entry point: router, navigation, lifecycle.
import * as store from './store.js';
import { S } from './store.js';
import { setLang, tt } from './i18n.js';
import { html, installDelegation, registerActions, toast, closeAllSheets } from './ui/dom.js';
import { icon } from './ui/common.js';
import { mountCharts } from './ui/chart.js';
import { go } from './ui/nav.js';

import * as home from './ui/views/home.js';
import * as train from './ui/views/train.js';
import * as workoutView from './ui/views/workout.js';
import * as food from './ui/views/food.js';
import * as progress from './ui/views/progress.js';
import * as tri from './ui/views/tri.js';
import * as coach from './ui/views/coach.js';
import * as settingsView from './ui/views/settings.js';
import * as onboarding from './ui/views/onboarding.js';

const ROUTES = { home, train, workout: workoutView, food, progress, tri, coach, settings: settingsView, onboarding };

const TABS = [
  ['home', 'home', () => tt('Accueil', 'Home')],
  ['train', 'calendar', () => tt('Entraînement', 'Training')],
  ['food', 'food', () => tt('Nutrition', 'Nutrition')],
  ['progress', 'chart', () => tt('Progrès', 'Progress')],
  ['coach', 'chat', () => tt('Coach', 'Coach')],
];
const TAB_OF = { workout: 'train', tri: 'progress', settings: 'home' };

export function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = h.split('?');
  const [name, ...rest] = path.split('/');
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  if (rest.length) params.id = rest.join('/');
  return { name: ROUTES[name] ? name : 'home', params };
}


let lastRouteKey = '';
function render() {
  const view = document.getElementById('view');
  let { name, params } = parseRoute();
  if (!store.profile() && name !== 'onboarding') { name = 'onboarding'; }
  if (store.profile() && name === 'onboarding' && !params.edit) { name = 'home'; }
  const mod = ROUTES[name];
  const key = name + JSON.stringify(params);
  const keepScroll = key === lastRouteKey;
  const y = window.scrollY;
  try {
    view.innerHTML = String(mod.render(params));
    mod.mount?.(view, params);
    mountCharts(view);
  } catch (e) {
    console.error(e);
    view.innerHTML = String(html`<div class="card error-card"><h2>${tt('Une erreur est survenue', 'Something went wrong')}</h2>
      <p class="muted">${String(e?.message || e)}</p>
      <p class="muted">${tt('Vos données sont intactes. Essayez de revenir à l’accueil.', 'Your data is safe. Try going back home.')}</p>
      <a class="btn primary" href="#/home">${tt('Accueil', 'Home')}</a></div>`);
  }
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  lastRouteKey = key;
  renderNav(name);
}

function renderNav(name) {
  const nav = document.getElementById('tabs');
  const hidden = name === 'onboarding';
  nav.hidden = hidden;
  document.body.classList.toggle('no-tabs', hidden);
  const active = TAB_OF[name] || name;
  nav.innerHTML = String(html`${TABS.map(([r, ic, label]) => html`<a href="#/${r}" class="tab ${active === r ? 'on' : ''}" aria-current="${active === r ? 'page' : 'false'}">${icon(ic)}<span>${label()}</span></a>`)}`);
}

registerActions({
  go: (el) => { closeAllSheets(); go(el.dataset.route, el.dataset.params ? JSON.parse(el.dataset.params) : {}); },
  back: () => history.back(),
});

async function boot() {
  installDelegation();
  try {
    await store.init();
  } catch (e) {
    document.getElementById('view').innerHTML = `<div class="card error-card"><h2>Stockage indisponible / Storage unavailable</h2>
      <p>${String(e.message || e)}</p><p>Safari : désactivez la navigation privée. / Safari: turn off Private Browsing.</p></div>`;
    return;
  }
  setLang(store.settings().lang);
  store.subscribe(() => { setLang(store.settings().lang); render(); });
  window.addEventListener('hashchange', () => { closeAllSheets(); render(); });
  window.addEventListener('rerender', () => render());
  render();
  document.body.classList.add('ready');
  if (S.meta.planUpgradeNotice) {
    delete S.meta.planUpgradeNotice;
    toast(tt('Programme mis à jour : jour jambes + séances haut du corps avec un peu de jambes', 'Program updated: leg day + upper-body days with some leg work'));
  }

  // Re-render at midnight / when coming back to the app so "today" stays right.
  let lastDay = new Date().toDateString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && new Date().toDateString() !== lastDay) { lastDay = new Date().toDateString(); render(); }
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(nw);
          }
        });
      });
    }).catch((e) => console.warn('SW', e));
  }
  window.addEventListener('online', () => toast(tt('Connexion rétablie', 'Back online')));
  window.addEventListener('offline', () => toast(tt('Hors ligne — tout continue de fonctionner', 'Offline — everything keeps working'), 'warn'));
}

function showUpdateBanner(worker) {
  const b = document.createElement('div');
  b.className = 'update-banner';
  b.innerHTML = `<span>${tt('Nouvelle version disponible. Vos données sont conservées.', 'New version available. Your data is kept.')}</span><button class="btn small primary">${tt('Mettre à jour', 'Update')}</button>`;
  b.querySelector('button').onclick = () => {
    worker.postMessage('skipWaiting');
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  };
  document.body.appendChild(b);
}

export { render };
boot();
