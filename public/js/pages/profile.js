import { html, raw, $, $$, avatar, stars, star, euro, dateLabel } from '../util.js';
import { api } from '../api.js';
import { state } from '../state.js';
import { navigate } from '../router.js';
import { arrow, dots, missionRow, empty } from '../components.js';
import { toast } from '../util.js';

export default async function profile({ params }) {
  const d = await api.get('/api/users/' + params.id);
  const p = d.profile;
  const provider = p.role === 'provider';
  const mine = d.myReview;

  return {
    title: p.name,
    view: html`
    <div class="wrap page">
      <header class="prof" data-reveal>
        ${avatar(p, 112)}
        <div class="prof__id">
          <p class="eyebrow">${provider ? 'Specialist' : 'Creator'}</p>
          <h1 class="h1">${p.name}</h1>
          ${p.headline ? html`<p class="lead">${p.headline}</p>` : ''}
          <div class="prof__meta">${stars(p.rating, p.reviews)}</div>
        </div>
        <div class="prof__act">
          ${d.isMe ? html`<a class="btn" href="/account">Edit profile ${arrow}</a>` : html`<button class="btn btn--primary" id="msg" type="button">Message ${arrow}</button>`}
        </div>
      </header>

      <div class="prof__body">
        ${p.bio ? html`<section class="block" data-reveal><h2 class="label">About</h2><p class="prose-p">${p.bio}</p></section>` : ''}
        ${p.skills.length ? html`<section class="block" data-reveal><h2 class="label">Skills</h2><p class="skills">${dots(p.skills)}</p></section>` : ''}
        ${p.links.length ? html`<section class="block" data-reveal><h2 class="label">Portfolio</h2>
          <ul class="plain">${p.links.map((l) => html`<li><a class="linkrow" href="${l.url}" target="_blank" rel="noopener noreferrer"><span>${l.label}</span><span class="arr">↗</span></a></li>`)}</ul></section>` : ''}

        ${provider ? html`<section class="block" data-reveal><h2 class="label">Services</h2>
          ${d.services.length ? html`<ul class="plain">${d.services.map((s) => html`
            <li class="svc"><div><h3 class="h4">${s.title}</h3><p class="muted">${s.category}${s.description ? ' · ' + s.description : ''}</p></div>
            <div class="svc__end">${s.priceFrom != null ? html`<span>from ${euro(s.priceFrom)}</span>` : ''}${d.isMe ? html`<button class="link" data-del="${s.id}" type="button">Remove</button>` : ''}</div></li>`)}</ul>`
            : html`<p class="muted">${d.isMe ? 'No services yet. Add your first one from “New”.' : 'No services listed yet.'}</p>`}</section>` : ''}

        ${!provider ? html`<section class="block" data-reveal><h2 class="label">Open missions</h2>
          ${d.missions.length ? html`<div class="list">${d.missions.map((m, i) => missionRow(m, i))}</div>` : html`<p class="muted">No open missions.</p>`}</section>` : ''}

        <section class="block" data-reveal><h2 class="label">Reviews</h2>
          ${d.reviews.length ? html`<ul class="plain reviews">${d.reviews.map((r) => html`
            <li><div class="rev__h"><a href="/u/${r.authorId}">${r.author}</a>${stars(r.rating)}<time>${dateLabel(r.createdAt)}</time></div>${r.comment ? html`<p>${r.comment}</p>` : ''}</li>`)}</ul>`
            : html`<p class="muted">No reviews yet.</p>`}
          ${!d.isMe ? html`
          <form class="form form--inline" id="review">
            <h3 class="h4">${mine ? 'Update your rating' : 'Rate this profile'}</h3>
            <div class="starpick" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((i) => html`<button type="button" role="radio" data-v="${i}" aria-checked="${String(mine ? mine.rating === i : false)}" aria-label="${i} star${i > 1 ? 's' : ''}">${raw(star(true))}</button>`)}</div>
            <div class="field"><label class="label" for="comment">Comment (optional)</label><textarea id="comment" rows="3" maxlength="600">${mine ? mine.comment : ''}</textarea></div>
            <p class="error" id="rev-error" role="alert" hidden></p>
            <button class="btn" type="submit">${mine ? 'Update' : 'Submit rating'} ${arrow}</button>
          </form>` : ''}
        </section>
      </div>
    </div>`,
    mount(root) {
      $('#msg', root)?.addEventListener('click', async () => {
        const { id } = await api.post('/api/conversations', { userId: p.id });
        navigate('/messages/' + id);
      });
      $$('[data-del]', root).forEach((b) => b.addEventListener('click', async () => {
        await api.del('/api/services/' + b.dataset.del); toast('Service removed.'); navigate(location.pathname);
      }));
      const form = $('#review', root); if (!form) return;
      let rating = mine ? mine.rating : 0;
      const paint = () => $$('.starpick button', form).forEach((b) => { const on = Number(b.dataset.v) <= rating; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(Number(b.dataset.v) === rating)); });
      paint();
      $('.starpick', form).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { rating = Number(b.dataset.v); paint(); } });
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#rev-error', form); err.hidden = true;
        try { await api.post(`/api/users/${p.id}/review`, { rating, comment: $('#comment', form).value }); toast('Thank you for your rating.'); navigate(location.pathname); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
    }
  };
}
