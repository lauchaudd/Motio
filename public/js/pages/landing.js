import { html, raw } from '../util.js';
import { state } from '../state.js';
import { arrow, pageHead } from '../components.js';
import { COMMISSION_TIERS } from '../config.js';

const curve = raw(`<svg class="curve" viewBox="0 0 1200 220" aria-hidden="true">
  <path class="curve__p" pathLength="1" d="M0 200 C 380 200, 520 24, 1160 24" fill="none" stroke="currentColor" stroke-width="1.4"/>
  <circle class="curve__d" cx="1160" cy="24" r="6" fill="var(--accent)"/></svg>`);

const steps = [
  ['Meet', 'Browse specialists or post a mission. Skills, portfolios and ratings make the right match easy to see.'],
  ['Agree', 'Talk directly, settle scope, budget and deadline. Everything stays in a single conversation.'],
  ['Deliver', 'Receive the final cut, rate the collaboration, and build a reputation that follows you.']
];

function sections() {
  const cats = state.categories.filter((c) => c !== 'Other');
  return html`
  <section class="sec wrap" id="how">
    <div class="sec__head" data-reveal><span class="idx">01</span><h2 class="h2">A simple way to finish <em>video work.</em></h2></div>
    <div class="steps">
      ${steps.map(([t, p], i) => html`<div class="step" data-reveal style="--d:${i * 90}ms"><span class="step__n">${'0' + (i + 1)}</span><h3 class="h3">${t}</h3><p>${p}</p></div>`)}
    </div>
  </section>

  <section class="sec wrap">
    <div class="sec__head" data-reveal><span class="idx">02</span><h2 class="h2">The people who <em>complete</em> the picture.</h2></div>
    <ul class="index">
      ${cats.map((c, i) => html`<li data-reveal style="--d:${i * 40}ms"><a href="/explore?type=providers&category=${encodeURIComponent(c)}"><span>${c}</span>${arrow}</a></li>`)}
    </ul>
  </section>

  <section class="sec wrap">
    <div class="sec__head" data-reveal><span class="idx">03</span><h2 class="h2">One flat fee. <em>No subscription.</em></h2></div>
    <div class="split">
      <p class="lead" data-reveal>Motio charges a small, fixed commission per project, set by its budget. Joining is free, and there is nothing to pay until a project is agreed.</p>
      <dl class="tiers" data-reveal style="--d:100ms">
        ${COMMISSION_TIERS.map((t) => html`<div><dt>${t.range}</dt><dd>${t.fee}</dd></div>`)}
      </dl>
    </div>
  </section>`;
}

export default function landing() {
  return {
    title: '',
    view: html`
    <section class="hero wrap">
      <p class="eyebrow" data-reveal>Creators &amp; specialists</p>
      <h1 class="display" data-reveal style="--d:60ms">Better work,<br><em>in motion<i class="stop">.</i></em></h1>
      <div class="hero__foot">
        <p class="lead" data-reveal style="--d:160ms">Motio brings video creators together with the editors, motion designers, VFX and sound artists who finish the work — from the first message to the final file.</p>
        <div class="hero__cta" data-reveal style="--d:240ms">
          <a class="btn btn--primary" href="/auth?mode=join">Join Motio ${arrow}</a>
          <a class="link" href="#how">How it works</a>
        </div>
      </div>
      <div class="hero__curve">${curve}</div>
    </section>
    ${sections()}
    <section class="closing"><div class="wrap">
      <h2 class="display display--m" data-reveal>Start your next <em>project<i class="stop">.</i></em></h2>
      <p data-reveal style="--d:80ms"><a class="btn btn--primary" href="/auth?mode=join">Create an account ${arrow}</a></p>
    </div></section>`
  };
}

export function about() {
  return {
    title: 'How it works',
    view: html`<div class="wrap page">${pageHead('About', html`Built for people who <em>make video.</em>`, 'Motio is a marketplace connecting creators with the specialists who bring their projects to life.')}</div>${sections()}`
  };
}
