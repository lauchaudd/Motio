import { state, gate } from './state.js';

const routes = [];
let current = null;
let token = 0;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

export const route = (pattern, loader, opts = {}) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:([a-z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$');
  routes.push({ re, keys, loader, ...opts });
};
const match = (path) => {
  for (const r of routes) {
    const m = r.re.exec(path);
    if (m) return { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
};

export function navigate(to, { replace = false } = {}) {
  if (to === location.pathname + location.search) return resolve();
  history[replace ? 'replaceState' : 'pushState']({}, '', to);
  return resolve();
}
/** Update the query string without re-rendering the page. */
export const setQuery = (search) => history.replaceState({}, '', location.pathname + (search ? '?' + search.replace(/^\?/, '') : ''));

function swap(fn) {
  if (!reduce.matches && document.startViewTransition) {
    const t = document.startViewTransition(fn);
    return t.updateCallbackDone.catch(() => {});
  }
  fn(); return Promise.resolve();
}

export async function resolve() {
  const my = ++token;
  const found = match(location.pathname) || match('/404');
  const { r, params } = found;
  const query = Object.fromEntries(new URLSearchParams(location.search));

  // Guards
  if (r.auth && !state.user) return navigate('/auth?next=' + encodeURIComponent(location.pathname + location.search), { replace: true });
  if (state.user && !r.legal) { const g = gate(); if (g) return navigate(g, { replace: true }); }
  if (r.guest && state.user) return navigate(gate() || '/', { replace: true });

  const main = document.getElementById('main');
  let page;
  try { page = await r.loader({ params, query, user: state.user }); }
  catch (e) {
    page = { title: 'Something went wrong', view: (await import('./pages/notfound.js')).errorView(e) };
  }
  if (my !== token) return;

  if (current && current.unmount) { try { current.unmount(); } catch { /* ignore */ } }
  await swap(() => {
    main.innerHTML = page.view.s;
    document.title = page.title ? `${page.title} — Motio` : 'Motio — Better work, in motion';
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.documentElement.dataset.page = r.name || '';
    window.dispatchEvent(new CustomEvent('motio:render'));
  });
  current = page;
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  if (page.mount) page.mount(main);
  main.focus({ preventScroll: true });
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download') || a.origin !== location.origin) return;
  const href = a.getAttribute('href');
  if (href.startsWith('#')) {
    const el = document.getElementById(href.slice(1));
    if (el) { e.preventDefault(); el.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' }); }
    return;
  }
  e.preventDefault();
  if (a.hash && a.pathname === location.pathname && a.search === location.search) {
    history.pushState({}, '', a.pathname + a.search + a.hash);
    document.getElementById(a.hash.slice(1))?.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    return;
  }
  navigate(a.pathname + a.search + a.hash);
});
window.addEventListener('popstate', resolve);
