import { html, raw, $, avatar, ago, clock } from '../util.js';
import { api } from '../api.js';
import { state, refreshUnread } from '../state.js';

const convItem = (c, active) => html`
  <li><a class="conv" href="/messages/${c.id}" ${active ? raw('aria-current="page"') : ''}>
    ${avatar(c.with, 44)}
    <span class="conv__main"><b>${c.with.name}</b><span>${c.last || 'No messages yet'}</span></span>
    <span class="conv__end">${c.lastAt ? html`<time>${ago(c.lastAt)}</time>` : ''}${c.unread ? html`<i class="pip" aria-label="${c.unread} unread"></i>` : ''}</span>
  </a></li>`;

const msgList = (messages) => html`${messages.map((m) => html`<div class="msg ${m.senderId === state.user.id ? 'msg--me' : 'msg--them'}"><p>${m.body}</p><time>${clock(m.createdAt)}</time></div>`)}`;

export default async function messages({ params }) {
  const id = params.id ? Number(params.id) : null;
  const [list, thread] = await Promise.all([api.get('/api/conversations'), id ? api.get('/api/conversations/' + id) : null]);
  refreshUnread();
  let timer;

  const listHtml = (rs) => rs.length ? html`${rs.map((c) => convItem(c, c.id === id))}` : html`<li class="muted conv-empty">No conversations yet. Message a specialist or reply to a mission to begin.</li>`;

  return {
    title: 'Messages',
    view: html`
    <div class="msgs ${id ? 'has-thread' : ''}">
      <aside class="msgs__list" aria-label="Conversations">
        <h1 class="h2" data-reveal>Messages</h1>
        <ul class="convs" id="convs">${listHtml(list.results)}</ul>
      </aside>
      <section class="msgs__thread" aria-label="Conversation">
        ${thread ? html`
          <header class="thread__head">
            <a class="link link--back thread__back" href="/messages">←</a>
            <a class="who" href="/u/${thread.with.id}">${avatar(thread.with, 44)}<span><b>${thread.with.name}</b><small>${thread.with.headline || ''}</small></span></a>
            ${thread.mission ? html`<a class="link thread__ctx" href="/m/${thread.mission.id}">${thread.mission.title} →</a>` : ''}
          </header>
          <div class="thread__body" id="body">${thread.messages.length ? msgList(thread.messages) : html`<p class="muted thread__empty">Say hello — this is the start of your conversation.</p>`}</div>
          <form class="composer" id="composer">
            <label class="sr" for="msg">Message</label>
            <textarea id="msg" rows="1" maxlength="4000" placeholder="Write a message" required></textarea>
            <button class="btn btn--primary btn--sm" type="submit">Send</button>
          </form>`
        : html`<div class="thread__blank"><p class="display display--s">Select a <em>conversation.</em></p></div>`}
      </section>
    </div>`,
    mount(root) {
      const body = $('#body', root);
      if (body) body.scrollTop = body.scrollHeight;
      const ta = $('#msg', root); const form = $('#composer', root);
      let count = thread ? thread.messages.length : 0;

      const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
      async function refresh(force) {
        try {
          const [l, t] = await Promise.all([api.get('/api/conversations'), id ? api.get('/api/conversations/' + id) : null]);
          $('#convs', root).innerHTML = listHtml(l.results).s;
          if (t && (force || t.messages.length !== count)) {
            const atEnd = body.scrollHeight - body.scrollTop - body.clientHeight < 120;
            count = t.messages.length;
            body.innerHTML = (count ? msgList(t.messages) : html`<p class="muted thread__empty">Say hello — this is the start of your conversation.</p>`).s;
            if (atEnd || force) body.scrollTop = body.scrollHeight;
            refreshUnread();
          }
        } catch { /* transient */ }
      }
      if (form) {
        ta.addEventListener('input', grow);
        ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); const text = ta.value.trim(); if (!text) return;
          ta.value = ''; grow();
          try { await api.post(`/api/conversations/${id}/messages`, { body: text }); await refresh(true); }
          catch (ex) { ta.value = text; }
        });
      }
      timer = setInterval(() => { if (document.visibilityState === 'visible') refresh(false); }, 6000);
    },
    unmount() { clearInterval(timer); }
  };
}
