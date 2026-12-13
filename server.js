'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db');

const PROD = process.env.NODE_ENV === 'production';
const PORT = process.env.PORT || 3000;
const SESSION_DAYS = 30;
const CATEGORIES = [
  'Video editing', 'Motion design 2D', 'Motion design 3D', 'VFX',
  'Sound design & SFX', 'Color grading', 'Thumbnails & graphics', 'Scriptwriting', 'Other'
];

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

/* ───────────────────────── helpers ───────────────────────── */
const parseJSON = (s, fallback) => { try { return JSON.parse(s); } catch { return fallback; } };
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Math.max(0, Math.round(Number(v))));
const tags = (v) => {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
  return [...new Set(arr.map((t) => str(t, 32)).filter(Boolean))].slice(0, 12);
};
const links = (v) => {
  if (!Array.isArray(v)) return [];
  return v.map((l) => ({ label: str(l && l.label, 40), url: str(l && l.url, 300) }))
    .filter((l) => /^https?:\/\/\S+$/i.test(l.url)).slice(0, 8)
    .map((l) => ({ label: l.label || new URL(l.url).hostname.replace(/^www\./, ''), url: l.url }));
};
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (res, code, message) => res.status(code).json({ error: message });

/* ───────────────────────── security headers ───────────────────────── */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  next();
});

app.use(express.json({ limit: '700kb' }));
app.use('/api', (req, res, next) => {
  // Light CSRF guard: state-changing requests must be JSON (SameSite=Lax cookie does the rest).
  if (!['GET', 'HEAD'].includes(req.method) && !req.is('application/json')) return fail(res, 415, 'JSON required.');
  next();
});

/* ───────────────────────── rate limit (auth) ───────────────────────── */
const hits = new Map();
const limit = (max, windowMs) => (req, res, next) => {
  const key = req.ip + req.path;
  const now = Date.now();
  const rec = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (rec.length >= max) return fail(res, 429, 'Too many attempts. Try again in a few minutes.');
  rec.push(now); hits.set(key, rec);
  next();
};
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();

/* ───────────────────────── sessions ───────────────────────── */
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
const setSession = (res, userId) => {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = Date.now() + SESSION_DAYS * 864e5;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)').run(token, userId, expires);
  res.setHeader('Set-Cookie', `motio_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${PROD ? '; Secure' : ''}`);
};
app.use((req, res, next) => {
  const token = cookies(req).motio_session;
  req.user = null;
  if (token) {
    const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?`).get(token, Date.now());
    if (row) { req.user = row; req.token = token; }
  }
  next();
});
const auth = (req, res, next) => (req.user ? next() : fail(res, 401, 'Please sign in.'));
const ready = (req, res, next) => (req.user.privacy_accepted_at && req.user.terms_accepted_at ? next() : fail(res, 403, 'Please accept the Privacy Policy and Terms first.'));
const member = [auth, ready];

/* ───────────────────────── serializers ───────────────────────── */
const ratingOf = db.prepare('SELECT ROUND(AVG(rating),1) AS avg, COUNT(*) AS count FROM reviews WHERE reviewed_id = ?');
const publicUser = (u) => {
  const r = ratingOf.get(u.id);
  return {
    id: u.id, name: u.name, role: u.role, headline: u.headline, bio: u.bio,
    skills: parseJSON(u.skills, []), links: parseJSON(u.links, []), avatar: u.avatar,
    rating: r.count ? r.avg : null, reviews: r.count, joined: u.created_at
  };
};
const selfUser = (u) => ({ ...publicUser(u), email: u.email, privacyAccepted: !!u.privacy_accepted_at, termsAccepted: !!u.terms_accepted_at });

/* Match score: how well a provider fits a mission (0–100). */
const norm = (s) => String(s).toLowerCase().trim();
function matchScore(user, mission) {
  const mine = new Set(parseJSON(user.skills, []).map(norm));
  const wanted = parseJSON(mission.skills, []).map(norm);
  const services = db.prepare('SELECT category FROM services WHERE user_id = ?').all(user.id).map((s) => norm(s.category));
  if (!mine.size && !services.length) return null;
  const cat = norm(mission.category);
  const catHit = services.includes(cat) || mine.has(cat) ? 1 : 0;
  const overlap = wanted.length ? wanted.filter((w) => mine.has(w)).length / wanted.length : catHit;
  return Math.round(100 * Math.min(1, 0.6 * overlap + 0.4 * catHit));
}
const missionOut = (m, viewer) => {
  const owner = db.prepare('SELECT * FROM users WHERE id = ?').get(m.user_id);
  const out = {
    id: m.id, title: m.title, category: m.category, summary: m.summary, details: m.details,
    skills: parseJSON(m.skills, []), budgetMin: m.budget_min, budgetMax: m.budget_max,
    deadline: m.deadline, status: m.status, createdAt: m.created_at,
    creator: { id: owner.id, name: owner.name, avatar: owner.avatar, rating: publicUser(owner).rating }
  };
  if (viewer && viewer.role === 'provider') { const sc = matchScore(viewer, m); if (sc !== null) out.match = sc; }
  return out;
};

/* ───────────────────────── meta ───────────────────────── */
app.get('/api/meta', (req, res) => res.json({ categories: CATEGORIES }));

/* ───────────────────────── auth ───────────────────────── */
app.post('/api/auth/register', limit(10, 3600e3), wrap(async (req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  const name = str(req.body.name, 60);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const role = req.body.role === 'provider' ? 'provider' : 'creator';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, 'Enter a valid email address.');
  if (name.length < 2) return fail(res, 400, 'Enter your name.');
  if (password.length < 8) return fail(res, 400, 'Password must be at least 8 characters.');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return fail(res, 409, 'An account with this email already exists.');
  const hash = await bcrypt.hash(password, 11);
  const info = db.prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?,?,?,?)').run(email, hash, name, role);
  setSession(res, info.lastInsertRowid);
  res.status(201).json({ user: selfUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)) });
}));

app.post('/api/auth/login', limit(15, 15 * 60e3), wrap(async (req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  const ok = u ? await bcrypt.compare(password, u.password_hash) : await bcrypt.compare(password, '$2a$11$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi');
  if (!u || !ok) return fail(res, 401, 'Incorrect email or password.');
  setSession(res, u.id);
  res.json({ user: selfUser(u) });
}));

app.post('/api/auth/logout', (req, res) => {
  if (req.token) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
  res.setHeader('Set-Cookie', 'motio_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => res.json({ user: req.user ? selfUser(req.user) : null }));

app.post('/api/me/accept', auth, (req, res) => {
  const now = new Date().toISOString();
  if (req.body.privacy) db.prepare('UPDATE users SET privacy_accepted_at = COALESCE(privacy_accepted_at, ?) WHERE id = ?').run(now, req.user.id);
  if (req.body.terms) db.prepare('UPDATE users SET terms_accepted_at = COALESCE(terms_accepted_at, ?) WHERE id = ?').run(now, req.user.id);
  res.json({ user: selfUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

app.patch('/api/me', member, (req, res) => {
  const b = req.body; const u = req.user;
  const name = b.name !== undefined ? str(b.name, 60) : u.name;
  if (name.length < 2) return fail(res, 400, 'Enter your name.');
  let avatar = u.avatar;
  if (b.avatar === null) avatar = null;
  else if (typeof b.avatar === 'string') {
    if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(b.avatar) || b.avatar.length > 600000) return fail(res, 400, 'Use a PNG, JPG or WebP image under 400 KB.');
    avatar = b.avatar;
  }
  db.prepare('UPDATE users SET name=?, role=?, headline=?, bio=?, skills=?, links=?, avatar=? WHERE id=?').run(
    name, b.role === 'provider' || b.role === 'creator' ? b.role : u.role,
    b.headline !== undefined ? str(b.headline, 90) : u.headline,
    b.bio !== undefined ? str(b.bio, 1200) : u.bio,
    b.skills !== undefined ? JSON.stringify(tags(b.skills)) : u.skills,
    b.links !== undefined ? JSON.stringify(links(b.links)) : u.links,
    avatar, u.id);
  res.json({ user: selfUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id)) });
});

app.post('/api/me/password', member, limit(10, 3600e3), wrap(async (req, res) => {
  const { current, next } = req.body;
  if (typeof next !== 'string' || next.length < 8) return fail(res, 400, 'New password must be at least 8 characters.');
  if (!(await bcrypt.compare(String(current || ''), req.user.password_hash))) return fail(res, 403, 'Current password is incorrect.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(next, 11), req.user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(req.user.id, req.token);
  res.json({ ok: true });
}));

/* ───────────────────────── explore ───────────────────────── */
app.get('/api/providers', member, (req, res) => {
  const q = str(req.query.q, 80).toLowerCase();
  const category = str(req.query.category, 40);
  const minRating = Number(req.query.minRating) || 0;
  let rows = db.prepare(`SELECT * FROM users WHERE role = 'provider' AND id != ?`).all(req.user.id);
  let out = rows.map((u) => {
    const services = db.prepare('SELECT category, price_from FROM services WHERE user_id = ?').all(u.id);
    return { ...publicUser(u), categories: [...new Set(services.map((s) => s.category))], priceFrom: services.reduce((m, s) => (s.price_from != null && (m === null || s.price_from < m) ? s.price_from : m), null) };
  });
  if (q) out = out.filter((u) => [u.name, u.headline, u.bio, ...u.skills, ...u.categories].join(' ').toLowerCase().includes(q));
  if (category) out = out.filter((u) => u.categories.includes(category) || u.skills.map(norm).includes(norm(category)));
  if (minRating) out = out.filter((u) => (u.rating || 0) >= minRating);
  out.sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.reviews - a.reviews);
  res.json({ results: out.slice(0, 60) });
});

app.get('/api/missions', member, (req, res) => {
  const q = str(req.query.q, 80).toLowerCase();
  const category = str(req.query.category, 40);
  const maxBudget = int(req.query.maxBudget);
  const minBudget = int(req.query.minBudget);
  let rows = db.prepare(`SELECT * FROM missions WHERE status = 'open' ORDER BY created_at DESC, id DESC LIMIT 200`).all();
  let out = rows.map((m) => missionOut(m, req.user));
  if (q) out = out.filter((m) => [m.title, m.summary, m.category, ...m.skills].join(' ').toLowerCase().includes(q));
  if (category) out = out.filter((m) => m.category === category);
  if (minBudget !== null) out = out.filter((m) => (m.budgetMax ?? m.budgetMin ?? 0) >= minBudget);
  if (maxBudget !== null) out = out.filter((m) => (m.budgetMin ?? 0) <= maxBudget);
  if (req.query.sort === 'match' && req.user.role === 'provider') out.sort((a, b) => (b.match || 0) - (a.match || 0));
  res.json({ results: out.slice(0, 60).map((m) => ({ ...m, details: undefined })) });
});

app.get('/api/missions/:id', member, (req, res) => {
  const m = db.prepare('SELECT * FROM missions WHERE id = ?').get(req.params.id);
  if (!m) return fail(res, 404, 'Mission not found.');
  res.json({ mission: missionOut(m, req.user), mine: m.user_id === req.user.id });
});

app.get('/api/users/:id', member, (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return fail(res, 404, 'Profile not found.');
  const reviews = db.prepare(`SELECT r.id, r.rating, r.comment, r.created_at AS createdAt, p.id AS authorId, p.name AS author, p.avatar AS authorAvatar
    FROM reviews r JOIN users p ON p.id = r.reviewer_id WHERE r.reviewed_id = ? ORDER BY r.created_at DESC LIMIT 30`).all(u.id);
  const services = db.prepare('SELECT id, title, category, description, price_from AS priceFrom FROM services WHERE user_id = ? ORDER BY id DESC').all(u.id);
  const missions = db.prepare(`SELECT * FROM missions WHERE user_id = ? AND status = 'open' ORDER BY id DESC`).all(u.id).map((m) => ({ ...missionOut(m, req.user), details: undefined }));
  const mine = db.prepare('SELECT rating, comment FROM reviews WHERE reviewer_id = ? AND reviewed_id = ?').get(req.user.id, u.id) || null;
  res.json({ profile: publicUser(u), services, missions, reviews, myReview: mine, isMe: u.id === req.user.id });
});

/* ───────────────────────── create / manage ───────────────────────── */
app.post('/api/services', member, (req, res) => {
  const b = req.body;
  const title = str(b.title, 90); const category = str(b.category, 40);
  if (title.length < 3) return fail(res, 400, 'Give your service a title.');
  if (!CATEGORIES.includes(category)) return fail(res, 400, 'Choose a category.');
  const info = db.prepare('INSERT INTO services (user_id, title, category, description, price_from) VALUES (?,?,?,?,?)')
    .run(req.user.id, title, category, str(b.description, 800), int(b.priceFrom));
  res.status(201).json({ id: info.lastInsertRowid });
});
app.delete('/api/services/:id', member, (req, res) => {
  db.prepare('DELETE FROM services WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

app.post('/api/missions', member, (req, res) => {
  const b = req.body;
  const title = str(b.title, 100); const category = str(b.category, 40); const summary = str(b.summary, 220);
  if (title.length < 3) return fail(res, 400, 'Give your mission a title.');
  if (!CATEGORIES.includes(category)) return fail(res, 400, 'Choose a category.');
  if (summary.length < 10) return fail(res, 400, 'Add a short summary (at least 10 characters).');
  const bMin = int(b.budgetMin); const bMax = int(b.budgetMax);
  if (bMin !== null && bMax !== null && bMin > bMax) return fail(res, 400, 'Minimum budget cannot exceed maximum.');
  const deadline = /^\d{4}-\d{2}-\d{2}$/.test(str(b.deadline, 10)) ? b.deadline : null;
  const info = db.prepare('INSERT INTO missions (user_id, title, category, summary, details, skills, budget_min, budget_max, deadline) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(req.user.id, title, category, summary, str(b.details, 4000), JSON.stringify(tags(b.skills)), bMin, bMax, deadline);
  res.status(201).json({ id: info.lastInsertRowid });
});
app.patch('/api/missions/:id', member, (req, res) => {
  const status = req.body.status === 'closed' ? 'closed' : 'open';
  const r = db.prepare('UPDATE missions SET status = ? WHERE id = ? AND user_id = ?').run(status, req.params.id, req.user.id);
  if (!r.changes) return fail(res, 404, 'Mission not found.');
  res.json({ ok: true });
});
app.delete('/api/missions/:id', member, (req, res) => {
  db.prepare('DELETE FROM missions WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

/* ───────────────────────── reviews ───────────────────────── */
app.post('/api/users/:id/review', member, (req, res) => {
  const target = Number(req.params.id);
  if (target === req.user.id) return fail(res, 400, 'You cannot review yourself.');
  if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(target)) return fail(res, 404, 'Profile not found.');
  const rating = Math.round(Number(req.body.rating));
  if (!(rating >= 1 && rating <= 5)) return fail(res, 400, 'Choose a rating from 1 to 5.');
  db.prepare(`INSERT INTO reviews (reviewer_id, reviewed_id, rating, comment) VALUES (?,?,?,?)
    ON CONFLICT(reviewer_id, reviewed_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, created_at = datetime('now')`)
    .run(req.user.id, target, rating, str(req.body.comment, 600));
  res.json({ ok: true });
});

/* ───────────────────────── messaging ───────────────────────── */
const pair = (a, b) => (a < b ? [a, b] : [b, a]);
const myConversation = (id, userId) => db.prepare('SELECT * FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)').get(id, userId, userId);

app.get('/api/conversations', member, (req, res) => {
  const rows = db.prepare(`SELECT c.*, 
      (SELECT body FROM messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) AS last_body,
      (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) AS last_at,
      (SELECT COUNT(*) FROM messages WHERE conversation_id = c.id AND sender_id != ? AND read_at IS NULL) AS unread
    FROM conversations c WHERE c.user_a = ? OR c.user_b = ? ORDER BY COALESCE(last_at, c.created_at) DESC`).all(req.user.id, req.user.id, req.user.id);
  const results = rows.map((c) => {
    const other = db.prepare('SELECT id, name, avatar, headline FROM users WHERE id = ?').get(c.user_a === req.user.id ? c.user_b : c.user_a);
    return { id: c.id, with: other, last: c.last_body, lastAt: c.last_at, unread: c.unread, missionId: c.mission_id };
  });
  res.json({ results, unread: results.reduce((n, c) => n + c.unread, 0) });
});

app.post('/api/conversations', member, (req, res) => {
  const other = Number(req.body.userId);
  if (!other || other === req.user.id || !db.prepare('SELECT 1 FROM users WHERE id = ?').get(other)) return fail(res, 400, 'Invalid recipient.');
  const [a, b] = pair(req.user.id, other);
  let c = db.prepare('SELECT * FROM conversations WHERE user_a = ? AND user_b = ?').get(a, b);
  if (!c) {
    const mid = db.prepare('SELECT id FROM missions WHERE id = ?').get(Number(req.body.missionId) || 0);
    const info = db.prepare('INSERT INTO conversations (user_a, user_b, mission_id) VALUES (?,?,?)').run(a, b, mid ? mid.id : null);
    c = { id: info.lastInsertRowid };
  }
  const body = str(req.body.message, 4000);
  if (body) db.prepare('INSERT INTO messages (conversation_id, sender_id, body) VALUES (?,?,?)').run(c.id, req.user.id, body);
  res.status(201).json({ id: c.id });
});

app.get('/api/conversations/:id', member, (req, res) => {
  const c = myConversation(req.params.id, req.user.id);
  if (!c) return fail(res, 404, 'Conversation not found.');
  db.prepare('UPDATE messages SET read_at = datetime(\'now\') WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL').run(c.id, req.user.id);
  const other = db.prepare('SELECT id, name, avatar, headline FROM users WHERE id = ?').get(c.user_a === req.user.id ? c.user_b : c.user_a);
  const messages = db.prepare('SELECT id, sender_id AS senderId, body, created_at AS createdAt FROM messages WHERE conversation_id = ? ORDER BY id ASC LIMIT 500').all(c.id);
  const mission = c.mission_id ? db.prepare('SELECT id, title FROM missions WHERE id = ?').get(c.mission_id) : null;
  res.json({ with: other, messages, mission });
});

app.post('/api/conversations/:id/messages', member, (req, res) => {
  const c = myConversation(req.params.id, req.user.id);
  if (!c) return fail(res, 404, 'Conversation not found.');
  const body = str(req.body.body, 4000);
  if (!body) return fail(res, 400, 'Write a message.');
  db.prepare('INSERT INTO messages (conversation_id, sender_id, body) VALUES (?,?,?)').run(c.id, req.user.id, body);
  res.status(201).json({ ok: true });
});

app.get('/api/unread', (req, res) => {
  if (!req.user) return res.json({ unread: 0 });
  res.json({ unread: db.prepare(`SELECT COUNT(*) AS n FROM messages m JOIN conversations c ON c.id = m.conversation_id
    WHERE (c.user_a = ? OR c.user_b = ?) AND m.sender_id != ? AND m.read_at IS NULL`).get(req.user.id, req.user.id, req.user.id).n });
});

app.use('/api', (req, res) => fail(res, 404, 'Not found.'));

/* ───────────────────────── static + SPA ───────────────────────── */
const pub = path.join(__dirname, 'public');
app.use(express.static(pub, { maxAge: PROD ? '1h' : 0, setHeaders: (res, p) => { if (/\.woff2$/.test(p)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));
app.use((req, res) => res.sendFile(path.join(pub, 'index.html')));

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  fail(res, err.type === 'entity.too.large' ? 413 : 500, err.type === 'entity.too.large' ? 'That file is too large.' : 'Something went wrong.');
});

app.listen(PORT, () => console.log(`Motio running on http://localhost:${PORT}`));
