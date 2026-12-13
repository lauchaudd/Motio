import { html, raw, $, $$, avatar } from './util.js';
import { state, subscribe } from './state.js';
import { mark } from './components.js';
import { CONTACT_EMAIL } from './config.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

const I = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v8.2a.8.8 0 0 1-.8.8H15v-6H9v6H4.8a.8.8 0 0 1-.8-.8z"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L3 10.5l7 3 3 7z"/><path d="M21 3L10 13.5"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/></svg>'
};

function headerHtml() {
  return html`
    <header class="hdr" id="hdr">
      <div class="hdr__in">
        <a class="brand" href="/" aria-label="Motio — home">${mark(26)}<span>Motio</span></a>
        <nav class="nav" aria-label="Primary">
          <a href="/#how" class="nav__quiet">How it works</a><a href="/auth">Sign in</a><a href="/auth?mode=join" class="nav__cta">Join</a>
        </nav>
      </div>
    </header>`;
}

function railHtml() {
  const p = location.pathname;
  const cur = (test) => (test ? raw('aria-current="page"') : '');
  const item = (href, icon, label, active, extra = '') => html`<a class="rail__item ${extra}" href="${href}" aria-label="${label}" ${cur(active)}>${raw(I[icon])}<span class="rail__tip">${label}</span></a>`;
  const u = state.user;
  return html`
    <aside class="rail" aria-label="Primary">
      <a class="rail__brand" href="/" aria-label="Motio — home">${mark(30)}</a>
      <nav class="rail__nav">
        ${item('/', 'home', 'Home', p === '/')}
        ${item('/explore', 'search', 'Explore', p.startsWith('/explore'))}
        ${item('/new', 'plus', u.role === 'provider' ? 'Add a service' : 'Post a mission', p.startsWith('/new'))}
        <a class="rail__item" href="/messages" aria-label="Messages${state.unread ? ', ' + state.unread + ' unread' : ''}" ${cur(p.startsWith('/messages'))}>${raw(I.send)}${state.unread ? html`<i class="pip"></i>` : ''}<span class="rail__tip">Messages</span></a>
      </nav>
      <a class="rail__item rail__account" href="/account" aria-label="Account" ${cur(p.startsWith('/account'))}>${u.avatar ? avatar(u, 36) : raw(I.user)}<span class="rail__tip">${u.name.split(' ')[0]}</span></a>
    </aside>`;
}

export function renderHeader() {
  document.body.classList.toggle('has-rail', !!state.user);
  $('#shell-header').innerHTML = (state.user ? railHtml() : headerHtml()).s;
  onScroll();
}

export function renderFooter() {
  $('#shell-footer').innerHTML = html`
    <footer class="ftr">
      <div class="wrap ftr__in">
        <a class="brand brand--sm" href="/">${mark(22)}<span>Motio</span></a>
        <nav class="ftr__nav" aria-label="Legal">
          <a href="/legal/privacy">Privacy</a><a href="/legal/terms">Terms</a><a href="mailto:${CONTACT_EMAIL}">Contact</a>
        </nav>
        <p class="ftr__c">© ${new Date().getFullYear()} Motio</p>
      </div>
    </footer>`.s;
}

function onScroll() { $('#hdr')?.classList.toggle('is-scrolled', window.scrollY > 8); }

function notice() {
  if (localStorage.getItem('motio_cookies')) return;
  const el = $('#shell-notice');
  el.innerHTML = html`
    <aside class="notice" role="dialog" aria-label="Cookies">
      <p>Motio uses a single essential cookie to keep you signed in. <a class="link" href="/legal/privacy#cookies">Details</a></p>
      <button class="link" id="notice-ok" type="button">Understood</button>
    </aside>`.s;
  requestAnimationFrame(() => el.firstElementChild.classList.add('on'));
  $('#notice-ok').addEventListener('click', () => {
    localStorage.setItem('motio_cookies', '1');
    el.firstElementChild.classList.remove('on'); setTimeout(() => (el.innerHTML = ''), 400);
  });
}

/* Entrance animations on scroll */
let io;
function observeReveals() {
  if (reduce.matches || !('IntersectionObserver' in window)) { $$('[data-reveal]').forEach((e) => e.classList.add('in')); return; }
  io?.disconnect();
  io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  $$('[data-reveal]:not(.in)').forEach((e) => io.observe(e));
}

export function initShell() {
  renderHeader(); renderFooter(); notice();
  subscribe(renderHeader);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('motio:render', () => { renderHeader(); observeReveals(); });
  window.addEventListener('motio:reveal', observeReveals);
}
