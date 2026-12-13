import { api } from './api.js';

export const state = { user: null, categories: [], unread: 0 };
const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const emit = () => subs.forEach((f) => f(state));

export async function boot() {
  const [me, meta] = await Promise.all([api.get('/api/me'), api.get('/api/meta')]);
  state.user = me.user; state.categories = meta.categories;
  if (state.user) await refreshUnread(); else emit();
}
export function setUser(u) { state.user = u; if (!u) state.unread = 0; emit(); }
export async function refreshUnread() {
  if (!state.user) return;
  try { state.unread = (await api.get('/api/unread')).unread; } catch { /* ignore */ }
  emit();
}
/** Where should a signed-in user go before using the app? */
export const gate = (u = state.user) => (!u ? null : !u.privacyAccepted ? '/legal/privacy' : !u.termsAccepted ? '/legal/terms' : null);
