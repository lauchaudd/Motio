import { html, raw, avatar, stars, budget, euro, ago } from './util.js';

export const mark = (size = 28) => raw(`<svg class="mark" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 25C12 25 13 8 28 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="28" cy="8" r="2.7" fill="var(--accent)"/></svg>`);

export const arrow = raw('<span class="arr" aria-hidden="true">→</span>');

export const dots = (items) => html`<span class="dots">${items.map((t) => html`<span>${t}</span>`)}</span>`;

export const matchBadge = (m) => (m.match != null ? html`<span class="match" title="Match with your profile"><b>${m.match}</b><small>% match</small></span>` : '');

export const providerRow = (u, i = 0) => html`
  <a class="row row--provider" href="/u/${u.id}" data-reveal style="--d:${i * 50}ms">
    ${avatar(u, 56)}
    <span class="row__main">
      <span class="row__title">${u.name}</span>
      <span class="row__sub">${u.headline || (u.categories[0] || 'Video specialist')}</span>
    </span>
    <span class="row__meta">${u.categories.length ? dots(u.categories.slice(0, 3)) : ''}</span>
    <span class="row__end">${stars(u.rating, u.reviews)}${u.priceFrom != null ? html`<span class="row__price">from ${euro(u.priceFrom)}</span>` : ''}</span>
  </a>`;

export const missionRow = (m, i = 0) => html`
  <a class="row row--mission" href="/m/${m.id}" data-reveal style="--d:${i * 50}ms">
    <span class="row__main">
      <span class="row__title">${m.title}</span>
      <span class="row__sub">${m.summary}</span>
      <span class="row__tags">${dots([...new Map([m.category, ...m.skills].map((t) => [t.toLowerCase(), t])).values()].slice(0, 3))}</span>
    </span>
    <span class="row__meta"><span class="row__budget">${budget(m.budgetMin, m.budgetMax)}</span><span class="row__muted">${m.creator.name} · ${ago(m.createdAt)}</span></span>
    <span class="row__end">${matchBadge(m)}</span>
  </a>`;

export const empty = (title, text, action) => html`
  <div class="empty" data-reveal><p class="empty__t">${title}</p><p>${text}</p>${action || ''}</div>`;

export const pageHead = (eyebrow, title, lead) => html`
  <header class="page-head">
    <p class="eyebrow" data-reveal>${eyebrow}</p>
    <h1 class="h1" data-reveal style="--d:60ms">${title}</h1>
    ${lead ? html`<p class="lead" data-reveal style="--d:120ms">${lead}</p>` : ''}
  </header>`;
