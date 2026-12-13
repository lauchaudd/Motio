import { html } from '../util.js';
import { arrow } from '../components.js';

export default function notfound() {
  return { title: 'Not found', view: html`<div class="wrap page page--narrow"><p class="eyebrow" data-reveal>404</p><h1 class="display display--m" data-reveal style="--d:60ms">Off the <em>timeline.</em></h1><p class="lead" data-reveal style="--d:120ms">This page doesn’t exist, or has moved.</p><p data-reveal style="--d:180ms"><a class="btn" href="/">Back to Motio ${arrow}</a></p></div>` };
}
export const errorView = (e) => html`<div class="wrap page page--narrow"><p class="eyebrow">Error</p><h1 class="h1">${e && e.status === 404 ? html`Not <em>found.</em>` : html`Something <em>went wrong.</em>`}</h1><p class="lead">${e && e.message}</p><p><a class="btn" href="/">Back to Motio ${arrow}</a></p></div>`;
