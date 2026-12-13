const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const part = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : v === false || v == null ? '' : esc(v));
/** Tagged template: interpolations are escaped unless wrapped in raw() or produced by html``. */
export const html = (strings, ...vals) => new Raw(strings.reduce((out, s, i) => out + s + (i < vals.length ? part(vals[i]) : ''), ''));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const euro = (n) => '€' + Number(n).toLocaleString('en-US');
export function budget(min, max) {
  if (min != null && max != null) return min === max ? euro(min) : `${euro(min)} – ${euro(max)}`;
  if (max != null) return `Up to ${euro(max)}`;
  if (min != null) return `From ${euro(min)}`;
  return 'Open budget';
}
export function dateLabel(d) {
  if (!d) return '';
  const dt = new Date(d.length === 10 ? d + 'T12:00:00' : d.replace(' ', 'T') + 'Z');
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function ago(d) {
  const t = new Date(d.replace(' ', 'T') + 'Z').getTime();
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return m + ' min';
  if (m < 1440) return Math.round(m / 60) + ' h';
  if (m < 10080) return Math.round(m / 1440) + ' d';
  return dateLabel(d);
}
export const clock = (d) => new Date(d.replace(' ', 'T') + 'Z').toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const initials = (name) => String(name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function avatar(u, size = 48) {
  const inner = u.avatar ? html`<img src="${u.avatar}" alt="">` : html`<span>${initials(u.name)}</span>`;
  return html`<span class="avatar" style="--s:${size}px">${inner}</span>`;
}

export const star = (fill) => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.4 5.3 5.8.6-4.3 3.9 1.2 5.7L10 14.4 4.9 17.3l1.2-5.7L1.8 7.7l5.8-.6z" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
export function stars(rating, count) {
  if (rating == null) return html`<span class="rating rating--none">No ratings yet</span>`;
  const full = Math.round(rating);
  return html`<span class="rating" aria-label="${rating} out of 5"><span class="rating__stars">${raw([1, 2, 3, 4, 5].map((i) => star(i <= full)).join(''))}</span><span class="rating__n">${rating}${count != null ? html` <i>(${count})</i>` : ''}</span></span>`;
}

export const debounce = (fn, ms = 220) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
}

/** Downscale an image file to a square JPEG data URL. */
export function imageToAvatar(file, size = 360) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => reject(new Error('This file is not a readable image.'));
    img.src = url;
  });
}
