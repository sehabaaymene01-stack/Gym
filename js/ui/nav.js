// Navigation helper (kept separate from app.js to avoid import cycles).
export function go(name, params = {}) {
  const { id, ...q } = params;
  const qs = new URLSearchParams(q).toString();
  const target = `#/${name}${id ? '/' + id : ''}${qs ? '?' + qs : ''}`;
  if (location.hash === target) window.dispatchEvent(new Event('rerender'));
  else location.hash = target;
}
export function currentParams() {
  const h = location.hash.replace(/^#\/?/, '');
  const [, qs] = h.split('?');
  return Object.fromEntries(new URLSearchParams(qs || ''));
}
export function setParam(k, v) {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = h.split('?');
  const p = new URLSearchParams(qs || '');
  if (v === null || v === undefined) p.delete(k); else p.set(k, v);
  const s = p.toString();
  history.replaceState(null, '', `#/${path}${s ? '?' + s : ''}`);
  window.dispatchEvent(new Event('rerender'));
}
