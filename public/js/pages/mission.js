import { html, $, avatar, stars, budget, dateLabel } from '../util.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { arrow, dots, matchBadge } from '../components.js';
import { toast } from '../util.js';

export default async function mission({ params }) {
  const { mission: m, mine } = await api.get('/api/missions/' + params.id);
  return {
    title: m.title,
    view: html`
    <div class="wrap page">
      <p data-reveal><a class="link link--back" href="/explore?type=creators">← All missions</a></p>
      <header class="page-head">
        <p class="eyebrow" data-reveal>${m.category}${m.status === 'closed' ? ' · Closed' : ''}</p>
        <h1 class="h1" data-reveal style="--d:60ms">${m.title}</h1>
        <p class="lead" data-reveal style="--d:120ms">${m.summary}</p>
      </header>

      <dl class="facts" data-reveal>
        <div><dt>Budget</dt><dd>${budget(m.budgetMin, m.budgetMax)}</dd></div>
        <div><dt>Deadline</dt><dd>${m.deadline ? dateLabel(m.deadline) : 'Flexible'}</dd></div>
        <div><dt>Posted</dt><dd>${dateLabel(m.createdAt)}</dd></div>
        ${m.match != null ? html`<div><dt>Your match</dt><dd>${matchBadge(m)}</dd></div>` : ''}
      </dl>

      <div class="mission">
        <div class="mission__main">
          ${m.details ? html`<section class="block" data-reveal><h2 class="label">The brief</h2><p class="prose-p">${m.details}</p></section>` : ''}
          ${m.skills.length ? html`<section class="block" data-reveal><h2 class="label">Skills wanted</h2><p class="skills">${dots(m.skills)}</p></section>` : ''}
        </div>
        <aside class="mission__side" data-reveal>
          <h2 class="label">Creator</h2>
          <a class="who" href="/u/${m.creator.id}">${avatar(m.creator, 56)}<span><b>${m.creator.name}</b>${stars(m.creator.rating)}</span></a>
          ${mine ? html`
            <div class="stack">
              <button class="btn" id="toggle" type="button">${m.status === 'open' ? 'Close mission' : 'Reopen mission'}</button>
              <button class="link" id="remove" type="button">Delete mission</button>
            </div>`
          : m.status === 'open' ? html`
            <div class="stack" id="contact">
              <button class="btn btn--primary" id="open-contact" type="button">Contact ${m.creator.name.split(' ')[0]} ${arrow}</button>
              <form class="form form--inline" id="contact-form" hidden>
                <div class="field"><label class="label" for="first">Your message</label><textarea id="first" rows="5" maxlength="4000" required placeholder="Introduce yourself and your approach."></textarea></div>
                <p class="error" id="c-error" role="alert" hidden></p>
                <button class="btn btn--primary" type="submit">Send ${arrow}</button>
              </form>
            </div>` : html`<p class="muted">This mission is closed.</p>`}
        </aside>
      </div>
    </div>`,
    mount(root) {
      $('#open-contact', root)?.addEventListener('click', (e) => { e.currentTarget.hidden = true; const f = $('#contact-form', root); f.hidden = false; $('#first', root).focus(); });
      $('#contact-form', root)?.addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#c-error', root); err.hidden = true;
        try { const { id } = await api.post('/api/conversations', { userId: m.creator.id, missionId: m.id, message: $('#first', root).value }); navigate('/messages/' + id); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
      $('#toggle', root)?.addEventListener('click', async () => { await api.patch('/api/missions/' + m.id, { status: m.status === 'open' ? 'closed' : 'open' }); toast('Mission updated.'); navigate(location.pathname); });
      $('#remove', root)?.addEventListener('click', async () => { if (!confirm('Delete this mission?')) return; await api.del('/api/missions/' + m.id); toast('Mission deleted.'); navigate('/'); });
    }
  };
}
