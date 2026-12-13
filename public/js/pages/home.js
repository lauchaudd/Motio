import { html } from '../util.js';
import { api } from '../api.js';
import { state } from '../state.js';
import { arrow, missionRow, providerRow, empty } from '../components.js';

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export default async function home({ user }) {
  const provider = user.role === 'provider';
  const [list] = await Promise.all([provider ? api.get('/api/missions?sort=match') : api.get('/api/providers')]);
  const rows = list.results.slice(0, 5);
  const first = user.name.split(' ')[0];
  const incomplete = !user.headline || !user.skills.length;

  return {
    title: 'Home',
    view: html`
    <div class="wrap page">
      <header class="page-head page-head--home">
        <p class="eyebrow" data-reveal>${provider ? 'Provider' : 'Creator'}</p>
        <h1 class="display display--m" data-reveal style="--d:60ms">${greeting()},<br><em>${first}.</em></h1>
      </header>

      <div class="quick" data-reveal style="--d:140ms">
        <a class="link" href="/new">${provider ? 'Add a service' : 'Post a mission'} ${arrow}</a>
        <a class="link" href="/messages">Messages${state.unread ? html` <b class="count">${state.unread}</b>` : ''} ${arrow}</a>
        <a class="link" href="/explore">Explore ${arrow}</a>
        ${incomplete ? html`<a class="link link--accent" href="/account">Complete your profile ${arrow}</a>` : ''}
      </div>

      <section class="block">
        <div class="block__head" data-reveal><h2 class="h2">${provider ? html`Missions for <em>you</em>` : html`Specialists to <em>meet</em>`}</h2>
          <a class="link" href="/explore${provider ? '?type=creators&sort=match' : ''}">See all ${arrow}</a></div>
        <div class="list">
          ${rows.length ? rows.map((r, i) => (provider ? missionRow(r, i) : providerRow(r, i)))
            : empty(provider ? 'No open missions yet.' : 'No specialists yet.', provider ? 'New missions appear here as creators post them.' : 'Specialists will appear here as they join.')}
        </div>
      </section>
    </div>`
  };
}
