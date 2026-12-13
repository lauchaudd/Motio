import { html, raw, $, $$, debounce } from '../util.js';

const CUR = raw('aria-current="page"');
import { api, qs } from '../api.js';
import { state } from '../state.js';
import { setQuery } from '../router.js';
import { missionRow, providerRow, empty } from '../components.js';

export default function explore({ query }) {
  const me = state.user;
  const type = ['providers', 'creators'].includes(query.type) ? query.type : me.role === 'provider' ? 'creators' : 'providers';
  const missions = type === 'creators';
  const f = { q: query.q || '', category: query.category || '', sort: query.sort || '', minRating: query.minRating || '', minBudget: query.minBudget || '', maxBudget: query.maxBudget || '' };

  const cat = (c, label) => html`<li><button type="button" class="opt" data-cat="${c}" aria-pressed="${String(f.category === c)}">${label}</button></li>`;

  return {
    title: 'Explore',
    view: html`
    <div class="wrap page">
      <header class="page-head">
        <p class="eyebrow" data-reveal>Explore</p>
        <h1 class="toggle" data-reveal style="--d:60ms">
          <a href="/explore?type=providers" ${missions ? '' : CUR}>Find a <em>provider</em></a>
          <a href="/explore?type=creators" ${missions ? CUR : ''}>Find a <em>creator</em></a>
        </h1>
      </header>

      <div class="search" data-reveal style="--d:120ms">
        <label class="sr" for="q">Search</label>
        <input id="q" type="search" placeholder="${missions ? 'Search missions, skills, categories' : 'Search names, skills, categories'}" value="${f.q}" autocomplete="off">
      </div>

      <div class="explore">
        <aside class="filters" data-reveal style="--d:160ms" aria-label="Filters">
          <div class="filter"><h2 class="label">Category</h2>
            <ul>${cat('', 'All')}${state.categories.map((c) => cat(c, c))}</ul></div>
          ${missions ? html`
            <div class="filter"><h2 class="label">Budget (€)</h2>
              <div class="range"><input id="minBudget" inputmode="numeric" placeholder="Min" value="${f.minBudget}" aria-label="Minimum budget"><span>—</span><input id="maxBudget" inputmode="numeric" placeholder="Max" value="${f.maxBudget}" aria-label="Maximum budget"></div></div>
            <div class="filter"><h2 class="label">Sort</h2>
              <ul><li><button type="button" class="opt" data-sort="" aria-pressed="${String(f.sort !== 'match')}">Newest</button></li>
              ${me.role === 'provider' ? html`<li><button type="button" class="opt" data-sort="match" aria-pressed="${String(f.sort === 'match')}">Best match</button></li>` : ''}</ul></div>`
          : html`
            <div class="filter"><h2 class="label">Rating</h2>
              <ul>${[['', 'Any'], ['4', '4 and up'], ['4.5', '4.5 and up']].map(([v, l]) => html`<li><button type="button" class="opt" data-rating="${v}" aria-pressed="${String(f.minRating === v)}">${l}</button></li>`)}</ul></div>`}
        </aside>
        <section class="results" aria-live="polite"><div class="list" id="results"></div></section>
      </div>
    </div>`,
    mount(root) {
      const box = $('#results', root);
      let seq = 0;
      async function load() {
        const my = ++seq;
        const params = missions ? { q: f.q, category: f.category, sort: f.sort, minBudget: f.minBudget, maxBudget: f.maxBudget } : { q: f.q, category: f.category, minRating: f.minRating };
        setQuery(qs({ type, ...params }));
        let data;
        try { data = await api.get(`/api/${missions ? 'missions' : 'providers'}${qs(params)}`); } catch (e) { box.innerHTML = empty('Could not load results.', e.message).s; return; }
        if (my !== seq) return;
        const out = data.results.length
          ? html`${data.results.map((r, i) => (missions ? missionRow(r, Math.min(i, 8)) : providerRow(r, Math.min(i, 8))))}`
          : empty('Nothing matches yet.', 'Try fewer filters or a different search.');
        box.innerHTML = out.s;
        window.dispatchEvent(new Event('motio:reveal'));
      }
      const mark = (sel, attr, val) => $$(sel, root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === val)));
      $('#q', root).addEventListener('input', debounce((e) => { f.q = e.target.value.trim(); load(); }));
      root.addEventListener('click', (e) => {
        const b = e.target.closest('button.opt'); if (!b) return;
        if ('cat' in b.dataset) { f.category = b.dataset.cat; mark('[data-cat]', 'cat', f.category); }
        if ('sort' in b.dataset) { f.sort = b.dataset.sort; mark('[data-sort]', 'sort', f.sort); }
        if ('rating' in b.dataset) { f.minRating = b.dataset.rating; mark('[data-rating]', 'rating', f.minRating); }
        load();
      });
      ['minBudget', 'maxBudget'].forEach((id) => $('#' + id, root)?.addEventListener('input', debounce((e) => { f[id] = e.target.value.replace(/\D/g, ''); load(); })));
      load();
    }
  };
}
