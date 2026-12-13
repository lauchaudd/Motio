import { html, raw, $ } from '../util.js';

const CUR = raw('aria-current="page"');
import { api } from '../api.js';
import { setUser, gate } from '../state.js';
import { navigate } from '../router.js';
import { arrow } from '../components.js';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

export default function auth({ query }) {
  const join = query.mode === 'join';
  return {
    title: join ? 'Join' : 'Sign in',
    view: html`
    <div class="wrap page page--narrow">
      <p class="eyebrow" data-reveal>${join ? 'Create your account' : 'Welcome back'}</p>
      <h1 class="h1" data-reveal style="--d:60ms">${join ? html`Join <em>Motio.</em>` : html`Sign <em>in.</em>`}</h1>
      <div class="tabs" data-reveal style="--d:100ms">
        <a href="/auth" ${join ? '' : CUR}>Sign in</a><a href="/auth?mode=join" ${join ? CUR : ''}>Join</a>
      </div>

      <form class="form" id="auth-form" novalidate data-reveal style="--d:140ms">
        ${join ? html`
          <fieldset class="choice">
            <legend class="label">I am</legend>
            <label><input type="radio" name="role" value="creator" checked><span><b>A creator</b><small>I need video work done.</small></span></label>
            <label><input type="radio" name="role" value="provider"><span><b>A specialist</b><small>I offer video services.</small></span></label>
          </fieldset>
          <div class="field"><label class="label" for="name">Name</label><input id="name" name="name" autocomplete="name" required></div>` : ''}
        <div class="field"><label class="label" for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label class="label" for="password">Password</label><input id="password" name="password" type="password" autocomplete="${join ? 'new-password' : 'current-password'}" minlength="8" required>${join ? html`<small class="hint">At least 8 characters.</small>` : ''}</div>
        <p class="error" id="auth-error" role="alert" hidden></p>
        <button class="btn btn--primary" type="submit">${join ? 'Create account' : 'Sign in'} ${arrow}</button>
      </form>
    </div>`,
    mount(root) {
      const form = $('#auth-form', root); const err = $('#auth-error', root);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); err.hidden = true;
        const data = Object.fromEntries(new FormData(form));
        const btn = form.querySelector('button'); btn.disabled = true;
        try {
          const { user } = await api.post(join ? '/api/auth/register' : '/api/auth/login', data);
          setUser(user);
          navigate(gate(user) || safeNext(query.next), { replace: true });
        } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
      });
    }
  };
}
