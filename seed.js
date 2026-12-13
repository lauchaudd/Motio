'use strict';
// Optional demo data for local testing:  npm run seed
// Creates a handful of demo accounts (password: motio-demo-2026). Safe to run twice.
const bcrypt = require('bcryptjs');
const db = require('./db');

const hash = bcrypt.hashSync('motio-demo-2026', 10);
const now = new Date().toISOString();
const add = db.prepare(`INSERT OR IGNORE INTO users (email,password_hash,name,role,headline,bio,skills,links,privacy_accepted_at,terms_accepted_at) VALUES (?,?,?,?,?,?,?,?,?,?)`);
const id = (email) => db.prepare('SELECT id FROM users WHERE email = ?').get(email).id;

const people = [
  ['camille@demo.motio', 'Camille Laurent', 'provider', 'Motion designer · titles & 3D', 'Ten years animating title sequences and product films. Calm process, fast turnarounds.', ['After Effects', 'Cinema 4D', 'Motion design 3D'], [{ label: 'Portfolio', url: 'https://example.com/camille' }]],
  ['hugo@demo.motio', 'Hugo Marchand', 'provider', 'Editor for YouTube & documentary', 'Rhythm-first editor. I cut long-form storytelling and punchy shorts.', ['Premiere Pro', 'DaVinci Resolve', 'Video editing'], [{ label: 'Instagram', url: 'https://instagram.com/' }]],
  ['ines@demo.motio', 'Inès Rochard', 'provider', 'Sound designer & SFX', 'Foley, ambience and mix for short films and social video.', ['Sound design & SFX', 'Pro Tools'], []],
  ['lea@demo.motio', 'Léa Fontaine', 'creator', 'Travel filmmaker', 'I film slow travel stories and need a polished finish.', [], [{ label: 'YouTube', url: 'https://youtube.com/' }]],
  ['noah@demo.motio', 'Noah Perrin', 'creator', 'Short-form creator', 'Daily reels about design and cities.', [], []]
];
for (const [email, name, role, headline, bio, skills, links] of people)
  add.run(email, hash, name, role, headline, bio, JSON.stringify(skills), JSON.stringify(links), now, now);

const svc = db.prepare('INSERT INTO services (user_id,title,category,description,price_from) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM services WHERE user_id = ? AND title = ?)');
const addSvc = (e, t, c, d, p) => svc.run(id(e), t, c, d, p, id(e), t);
addSvc('camille@demo.motio', 'Animated title sequences', 'Motion design 3D', 'Bespoke 3D titles, delivered in 4K.', 250);
addSvc('camille@demo.motio', 'Logo stings', 'Motion design 2D', 'Five-second brand reveals.', 90);
addSvc('hugo@demo.motio', 'Long-form YouTube edit', 'Video editing', 'Up to 20 minutes, two revision rounds.', 120);
addSvc('ines@demo.motio', 'Sound design for shorts', 'Sound design & SFX', 'Foley, ambience and final mix.', 60);

const mis = db.prepare('INSERT INTO missions (user_id,title,category,summary,details,skills,budget_min,budget_max,deadline) SELECT ?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM missions WHERE user_id = ? AND title = ?)');
const addMis = (e, t, c, s, d, sk, a, b, dl) => mis.run(id(e), t, c, s, d, JSON.stringify(sk), a, b, dl, id(e), t);
addMis('lea@demo.motio', 'Edit a 12-minute travel film', 'Video editing', 'Raw footage from three weeks in Portugal, to cut into a calm 12-minute film.', 'About 2 hours of 4K footage and an existing voice-over. Reference films provided. Delivery in 16:9 and a 9:16 teaser.', ['Premiere Pro', 'Video editing'], 150, 300, '2027-01-31');
addMis('lea@demo.motio', 'Animated title for a series', 'Motion design 3D', 'A short, elegant 3D title for a new travel series.', 'Five seconds, transparent background and a sound-on version.', ['Cinema 4D', 'After Effects'], 200, 400, null);
addMis('noah@demo.motio', 'Sound design for reels', 'Sound design & SFX', 'Recurring sound design for 30-second city reels.', 'Four reels per month. Light foley and a punchy mix.', ['Sound design & SFX'], 40, 80, null);

const rev = db.prepare('INSERT OR IGNORE INTO reviews (reviewer_id,reviewed_id,rating,comment) VALUES (?,?,?,?)');
rev.run(id('lea@demo.motio'), id('camille@demo.motio'), 5, 'Precise, fast and a joy to work with.');
rev.run(id('noah@demo.motio'), id('camille@demo.motio'), 4, 'Great result, a little slow on the first round.');
rev.run(id('lea@demo.motio'), id('hugo@demo.motio'), 5, 'Understood the story immediately.');

console.log('Demo data ready. Sign in with e.g. lea@demo.motio / camille@demo.motio — password: motio-demo-2026');
