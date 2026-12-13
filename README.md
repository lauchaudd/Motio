# Motio — v3 (full rebuild)

Better work, in motion. A marketplace connecting video creators with editors, motion designers, VFX and sound artists.

**Stack** — Node 22.13+, Express 5, SQLite (Node's built-in `node:sqlite`, no native build), vanilla ES modules on the front end. No build step, no front-end dependencies, fonts self-hosted.

## Run locally
```bash
npm install
npm run seed     # optional demo accounts (password: motio-demo-2026)
npm start        # http://localhost:3000
```
Demo logins after seeding: `lea@demo.motio` (creator) · `camille@demo.motio` (specialist).

## Deploy on Render
- Build command: `npm install` · Start command: `npm start`
- Environment: `NODE_ENV=production` and `NODE_VERSION=22` (or newer)
- **SQLite lives in a file.** On Render's free plan the disk is wiped at each deploy/restart, so accounts disappear. For anything beyond throwaway tests, attach a persistent disk (paid plan), mount it e.g. at `/var/data` and set `DB_PATH=/var/data/motio.db`.

## Structure
```
server.js          API + static hosting + SPA fallback
db.js              SQLite schema (created automatically)
seed.js            optional demo data
public/
  index.html
  css/main.css     the whole design system (tokens → components → pages)
  js/              router, state, api, shell, components
  js/pages/        landing, home, auth, legal, explore, profile, mission, create, messages, account
  js/config.js     contact email, legal date, commission tiers  ← edit before launch
  fonts/           Instrument Serif + Inter (self-hosted)
```

## Before going live
- Set the real contact email in `public/js/config.js`.
- The Privacy Policy and Terms in `public/js/pages/legal.js` are drafts. Have them reviewed.
- Commission tiers (home page) are in `public/js/config.js`.
