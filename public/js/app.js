import { boot, state } from './state.js';
import { route, resolve } from './router.js';
import { initShell } from './shell.js';
import { refreshUnread } from './state.js';

const lazy = (file, fn = 'default') => (ctx) => import(`./pages/${file}.js`).then((m) => m[fn](ctx));

route('/', (ctx) => import(`./pages/${ctx.user ? 'home' : 'landing'}.js`).then((m) => m.default(ctx)), { name: 'home', auth: false });
route('/about', lazy('landing', 'about'), { name: 'about' });
route('/auth', lazy('auth'), { name: 'auth', guest: true });
route('/legal/:doc', lazy('legal'), { name: 'legal', legal: true });
route('/explore', lazy('explore'), { name: 'explore', auth: true });
route('/u/:id', lazy('profile'), { name: 'profile', auth: true });
route('/m/:id', lazy('mission'), { name: 'mission', auth: true });
route('/new', lazy('create'), { name: 'new', auth: true });
route('/messages', lazy('messages'), { name: 'messages', auth: true });
route('/messages/:id', lazy('messages'), { name: 'messages', auth: true });
route('/account', lazy('account'), { name: 'account', auth: true });
route('/404', lazy('notfound'), { name: 'notfound' });

(async () => {
  try { await boot(); } catch { /* offline: continue as signed out */ }
  initShell();
  await resolve();
  setInterval(() => { if (document.visibilityState === 'visible' && state.user) refreshUnread(); }, 30000);
})();
