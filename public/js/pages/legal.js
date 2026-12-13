import { html, $ } from '../util.js';
import { api } from '../api.js';
import { state, setUser, gate } from '../state.js';
import { navigate } from '../router.js';
import { arrow } from '../components.js';
import { CONTACT_EMAIL, LEGAL_UPDATED } from '../config.js';

const docs = {
  privacy: {
    title: 'Privacy Policy',
    intro: 'We collect only what Motio needs to work, and we never sell it.',
    sections: [
      ['Who we are', [`Motio is a marketplace connecting video creators with specialists. For any question about your data, write to ${CONTACT_EMAIL}.`]],
      ['What we collect', ['Account details you give us: name, email address and a hashed password.', 'Profile content you choose to publish: photo, headline, biography, skills, portfolio links, services, missions and reviews.', 'Messages you exchange with other members, so that conversations can be delivered and kept.']]
      ,
      ['Why we use it', ['To run your account, show your profile to other members, match missions with specialists and deliver messages. We do not use your data for advertising and we do not sell it.']],
      ['Who can see it', ['Your profile, services, missions and reviews are visible to signed-in members. Messages are visible only to the people in the conversation. Our hosting providers process data on our behalf.']],
      ['Cookies', ['Motio sets one essential cookie that keeps you signed in. It is not used for tracking. A small entry in your browser storage remembers that you have seen this notice.'], 'cookies'],
      ['Retention', ['We keep your data while your account is active. Ask us to delete your account and we will remove your profile and messages, except where the law requires us to keep certain records.']],
      ['Your rights', ['Under the GDPR you can access, correct, export or delete your data and object to its processing. Write to us and we will answer within one month. You may also complain to the CNIL, the French data protection authority.']]
    ]
  },
  terms: {
    title: 'Terms of Use',
    intro: 'The rules of the road for creators and specialists on Motio.',
    sections: [
      ['The service', ['Motio is a platform that helps creators and specialists find each other, talk and agree on video projects. Motio is an intermediary: the contract for each project is between the creator and the specialist.']],
      ['Your account', ['You must be at least 18 and provide accurate information. You are responsible for your password and for everything done through your account.']],
      ['Projects and payment', ['Scope, price, deadline and deliverables are agreed between the two parties. Motio charges a flat commission based on the project budget, as shown on the home page. During the beta, commissions are collected manually and Motio will contact you directly.']],
      ['Your content', ['You keep the rights to what you publish. You grant Motio a licence to display it on the platform so the service can work. You must own, or have permission to use, everything you post, including portfolio material.']],
      ['Acceptable use', ['No harassment, fraud, impersonation or illegal content. Do not use Motio to take clients off the platform to avoid the commission, scrape member data, or disrupt the service. We may remove content or suspend accounts that break these rules.']],
      ['Reviews', ['Ratings should reflect a real collaboration and be honest and civil. We may remove reviews that are abusive or fraudulent.']],
      ['Liability', ['Motio is provided as is during the beta. We are not responsible for the quality, delivery or legality of work agreed between members, and, to the extent the law allows, our liability is limited to the commission paid for the project concerned.']],
      ['Changes and law', ['We may update these terms and will tell you about material changes. French law applies, and the courts of France have jurisdiction, without affecting your consumer rights.']]
    ]
  }
};

export default function legal({ params }) {
  const key = params.doc === 'terms' ? 'terms' : params.doc === 'privacy' ? 'privacy' : null;
  if (!key) return import('./notfound.js').then((m) => m.default());
  const d = docs[key];
  const u = state.user;
  const pending = u && !(key === 'privacy' ? u.privacyAccepted : u.termsAccepted);
  const step = key === 'privacy' ? 1 : 2;

  return {
    title: d.title,
    view: html`
    <div class="wrap page page--doc">
      <p class="eyebrow" data-reveal>${pending ? `Step ${step} of 2` : 'Legal'} · Updated ${LEGAL_UPDATED}</p>
      <h1 class="h1" data-reveal style="--d:60ms">${d.title}</h1>
      <p class="lead" data-reveal style="--d:120ms">${d.intro}</p>
      <div class="prose">
        ${d.sections.map(([h, ps, id], i) => html`<section ${id ? html`id="${id}"` : ''} data-reveal><h2 class="h3"><span class="idx">${String(i + 1).padStart(2, '0')}</span> ${h}</h2>${ps.map((p) => html`<p>${p}</p>`)}</section>`)}
      </div>
      <nav class="doc-switch" data-reveal><a class="link" href="/legal/${key === 'privacy' ? 'terms' : 'privacy'}">${key === 'privacy' ? 'Terms of Use' : 'Privacy Policy'} ${arrow}</a></nav>
      ${pending ? html`
        <div class="accept">
          <p>${key === 'privacy' ? 'Please read and accept the Privacy Policy to continue.' : 'One last step: accept the Terms of Use to enter Motio.'}</p>
          <div><button class="btn btn--primary" id="accept" type="button">I have read and accept ${arrow}</button>
          <button class="link" id="decline" type="button">Sign out</button></div>
        </div>` : ''}
    </div>`,
    mount(root) {
      if (!pending) return;
      $('#accept', root).addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        const { user } = await api.post('/api/me/accept', key === 'privacy' ? { privacy: true } : { terms: true });
        setUser(user); navigate(gate(user) || '/');
      });
      $('#decline', root).addEventListener('click', async () => { await api.post('/api/auth/logout'); setUser(null); navigate('/'); });
    }
  };
}
