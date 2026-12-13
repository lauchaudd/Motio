import { html, raw, $, $$, avatar, imageToAvatar, toast } from '../util.js';
import { api } from '../api.js';
import { state, setUser } from '../state.js';
import { navigate } from '../router.js';
import { arrow } from '../components.js';

const linkRow = (l = { label: '', url: '' }) => html`
  <div class="linkedit"><input class="l-label" placeholder="Label (e.g. Instagram)" value="${l.label}" aria-label="Link label"><input class="l-url" type="url" placeholder="https://" value="${l.url}" aria-label="Link URL"><button class="link" type="button" data-rm aria-label="Remove link">Remove</button></div>`;

export default function account() {
  const u = state.user;
  return {
    title: 'Account',
    view: html`
    <div class="wrap page page--narrow">
      <p class="eyebrow" data-reveal>Account</p>
      <h1 class="h1" data-reveal style="--d:60ms">Your <em>profile.</em></h1>
      <p data-reveal style="--d:100ms"><a class="link" href="/u/${u.id}">View public profile ${arrow}</a></p>

      <section class="block" data-reveal>
        <h2 class="label">Photo</h2>
        <div class="photo"><span id="av">${avatar(u, 96)}</span>
          <div><label class="btn btn--sm" for="file">Change photo</label><input id="file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
          ${u.avatar ? html`<button class="link" id="rm-photo" type="button">Remove</button>` : ''}</div></div>
      </section>

      <form class="form" id="profile" data-reveal>
        <h2 class="label">Details</h2>
        <fieldset class="choice choice--row">
          <legend class="label">I am</legend>
          <label><input type="radio" name="role" value="creator" ${u.role === 'creator' ? raw('checked') : ''}><span><b>A creator</b></span></label>
          <label><input type="radio" name="role" value="provider" ${u.role === 'provider' ? raw('checked') : ''}><span><b>A specialist</b></span></label>
        </fieldset>
        <div class="field"><label class="label" for="name">Name</label><input id="name" name="name" value="${u.name}" maxlength="60" required></div>
        <div class="field"><label class="label" for="headline">Headline</label><input id="headline" name="headline" value="${u.headline}" maxlength="90" placeholder="Motion designer · 3D &amp; titles"></div>
        <div class="field"><label class="label" for="bio">About</label><textarea id="bio" name="bio" rows="5" maxlength="1200">${u.bio}</textarea></div>
        <div class="field"><label class="label" for="skills">Skills <span class="muted">comma separated</span></label><input id="skills" name="skills" value="${u.skills.join(', ')}" placeholder="After Effects, Cinema 4D, color grading"></div>
        <div class="field"><span class="label">Portfolio links</span><div id="links">${(u.links.length ? u.links : [undefined]).map((l) => linkRow(l))}</div>
          <button class="link" id="add-link" type="button">+ Add a link</button></div>
        <p class="error" id="p-error" role="alert" hidden></p>
        <button class="btn btn--primary" type="submit">Save changes ${arrow}</button>
      </form>

      <form class="form" id="pw" data-reveal>
        <h2 class="label">Password</h2>
        <div class="field"><label class="label" for="current">Current password</label><input id="current" type="password" autocomplete="current-password" required></div>
        <div class="field"><label class="label" for="next">New password</label><input id="next" type="password" autocomplete="new-password" minlength="8" required></div>
        <p class="error" id="pw-error" role="alert" hidden></p>
        <button class="btn" type="submit">Update password</button>
      </form>

      <section class="block" data-reveal>
        <p class="muted">Signed in as ${u.email}</p>
        <button class="link" id="logout" type="button">Sign out</button>
      </section>
    </div>`,
    mount(root) {
      const save = async (patch, msg) => { const { user } = await api.patch('/api/me', patch); setUser(user); toast(msg); return user; };
      $('#file', root).addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try { await save({ avatar: await imageToAvatar(f) }, 'Photo updated.'); navigate('/account'); } catch (ex) { toast(ex.message); }
      });
      $('#rm-photo', root)?.addEventListener('click', async () => { await save({ avatar: null }, 'Photo removed.'); navigate('/account'); });

      const links = $('#links', root);
      $('#add-link', root).addEventListener('click', () => { links.insertAdjacentHTML('beforeend', linkRow().s); links.lastElementChild.querySelector('input').focus(); });
      links.addEventListener('click', (e) => { if (e.target.matches('[data-rm]')) { const row = e.target.closest('.linkedit'); if (links.children.length > 1) row.remove(); else $$('input', row).forEach((i) => (i.value = '')); } });

      $('#profile', root).addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#p-error', root); err.hidden = true;
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        const patch = { name: fd.name, role: fd.role, headline: fd.headline, bio: fd.bio, skills: fd.skills.split(','),
          links: $$('.linkedit', links).map((r) => ({ label: $('.l-label', r).value, url: $('.l-url', r).value.trim() })).filter((l) => l.url) };
        try { await save(patch, 'Profile saved.'); } catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
      $('#pw', root).addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#pw-error', root); err.hidden = true;
        try { await api.post('/api/me/password', { current: $('#current', root).value, next: $('#next', root).value }); e.currentTarget.reset(); toast('Password updated.'); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
      $('#logout', root).addEventListener('click', async () => { await api.post('/api/auth/logout'); setUser(null); navigate('/'); });
    }
  };
}
