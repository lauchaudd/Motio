import { html, raw, $ } from '../util.js';
import { api } from '../api.js';
import { state } from '../state.js';
import { navigate } from '../router.js';
import { arrow } from '../components.js';

const CUR = raw('aria-current="page"');

export default function create({ query }) {
  const me = state.user;
  const mission = (query.type || (me.role === 'creator' ? 'mission' : 'service')) === 'mission';
  const opts = html`<option value="" disabled selected>Choose…</option>${state.categories.map((c) => html`<option>${c}</option>`)}`;

  return {
    title: mission ? 'Post a mission' : 'Add a service',
    view: html`
    <div class="wrap page page--narrow">
      <p class="eyebrow" data-reveal>New</p>
      <h1 class="h1" data-reveal style="--d:60ms">${mission ? html`Post a <em>mission.</em>` : html`Add a <em>service.</em>`}</h1>
      <div class="tabs" data-reveal style="--d:100ms">
        <a href="/new?type=mission" ${mission ? CUR : ''}>Mission</a><a href="/new?type=service" ${mission ? '' : CUR}>Service</a>
      </div>

      <form class="form" id="create" novalidate data-reveal style="--d:140ms">
        <div class="field"><label class="label" for="title">Title</label><input id="title" name="title" maxlength="${mission ? 100 : 90}" required placeholder="${mission ? 'Edit a 10-minute documentary' : 'Cinematic video editing'}"></div>
        <div class="field"><label class="label" for="category">Category</label><select id="category" name="category" required>${opts}</select></div>
        ${mission ? html`
          <div class="field"><label class="label" for="summary">Summary <span class="muted">shown in search</span></label><input id="summary" name="summary" maxlength="220" required placeholder="One or two lines on what you need."></div>
          <div class="field"><label class="label" for="details">Brief <span class="muted">optional</span></label><textarea id="details" name="details" rows="7" maxlength="4000" placeholder="Context, references, deliverables, formats…"></textarea></div>
          <div class="field"><label class="label" for="skills">Skills wanted <span class="muted">comma separated</span></label><input id="skills" name="skills" placeholder="After Effects, sound design, color"></div>
          <div class="pair">
            <div class="field"><label class="label" for="budgetMin">Budget min (€)</label><input id="budgetMin" name="budgetMin" inputmode="numeric"></div>
            <div class="field"><label class="label" for="budgetMax">Budget max (€)</label><input id="budgetMax" name="budgetMax" inputmode="numeric"></div>
          </div>
          <div class="field"><label class="label" for="deadline">Deadline <span class="muted">optional</span></label><input id="deadline" name="deadline" type="date"></div>`
        : html`
          <div class="field"><label class="label" for="description">Description</label><textarea id="description" name="description" rows="5" maxlength="800" placeholder="What you do, your process, turnaround."></textarea></div>
          <div class="field"><label class="label" for="priceFrom">Starting price (€)</label><input id="priceFrom" name="priceFrom" inputmode="numeric"></div>`}
        <p class="error" id="c-error" role="alert" hidden></p>
        <button class="btn btn--primary" type="submit">${mission ? 'Publish mission' : 'Add service'} ${arrow}</button>
      </form>
    </div>`,
    mount(root) {
      const form = $('#create', root); const err = $('#c-error', root);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); err.hidden = true;
        const data = Object.fromEntries(new FormData(form));
        if (data.skills) data.skills = data.skills.split(',');
        const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
        try {
          const { id } = await api.post(mission ? '/api/missions' : '/api/services', data);
          navigate(mission ? '/m/' + id : '/u/' + me.id);
        } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
      });
    }
  };
}
