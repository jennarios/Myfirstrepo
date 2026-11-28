// Good Reel Hunting prototype server — no dependencies, just Node.js.
// Run with: node server.js   (then open http://localhost:3000)

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MOVIES, SERVICES } = require('./data/catalog');
const { createStore } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const CLUE_COUNT = 5;

// ---------- storage ----------
// Filled in by start() below — see store.js for where nights are saved.
let db = { nights: {} };
let save = () => {};
let store = null;

const rid = (bytes = 9) => crypto.randomBytes(bytes).toString('base64url');
const movieById = Object.fromEntries(MOVIES.map((mv) => [mv.id, mv]));

function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 6 }, () => A[crypto.randomInt(A.length)]).join(''); }
  while (Object.values(db.nights).some((n) => n.code === c));
  return c;
}

// ---------- movie access rules ----------
// A movie is available if it's included with one of the host's services, or,
// when the host allows paid movies, if it can be rented/bought within the cap.
function accessFor(movie, night) {
  const sub = movie.subs.find((s) => night.services.includes(s));
  if (sub) return { service: sub, type: 'included', price: 0 };
  if (!night.allowPaid) return null;
  const cap = night.priceCap === 'any' ? Infinity : Number(night.priceCap);
  const opt = movie.paid.filter((p) => p.price <= cap).sort((a, b) => a.price - b.price)[0];
  return opt ? { ...opt } : null;
}

// What guests are allowed to see about a movie — no services, no prices.
const publicMovie = (mv) => mv && ({
  id: mv.id, title: mv.title, year: mv.year, rating: mv.rating,
  genre: mv.genre, runtime: mv.runtime, blurb: mv.blurb,
});

function clues(mv) {
  const words = mv.title.split(/\s+/).length;
  return [
    `Genre: ${mv.genre}`,
    `Released in the ${Math.floor(mv.year / 10) * 10}s`,
    `Rated ${mv.rating} · ${mv.runtime} minutes long`,
    `The plot: ${mv.blurb}`,
    `The title starts with "${mv.title[0]}" and has ${words} word${words === 1 ? '' : 's'}`,
  ];
}

// ---------- the draw ----------
// Duplicates win: if 2+ people picked the same movie, the most-picked movie
// wins (ties broken at random). If every pick is different, draw at random.
function draw(n) {
  const counts = {};
  for (const mid of Object.values(n.picks)) counts[mid] = (counts[mid] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  const pool = max >= 2
    ? Object.keys(counts).filter((k) => counts[k] === max)
    : Object.keys(counts);
  n.winner = pool.length ? pool[crypto.randomInt(pool.length)] : null;
  n.winnerVotes = n.winner ? counts[n.winner] : 0;
  n.totalPicks = Object.values(n.picks).length;
  n.drawMethod = !n.winner ? 'none' : max >= 2 ? (pool.length > 1 ? 'tie' : 'majority') : 'random';
  n.drawn = true;
}

// Move the night forward based on the clock.
function tick(n, now = Date.now()) {
  let changed = false;
  if (!n.drawn && now >= n.arriveAt) { draw(n); changed = true; }
  if (!n.revealed && now >= n.startAt) { if (!n.drawn) draw(n); n.revealed = true; changed = true; }
  if (changed) save();
}

const stageOf = (n) => (n.revealed ? 'showtime' : n.drawn ? 'seating' : 'planning');

function clueState(n, now) {
  const span = Math.max(1, n.startAt - n.arriveAt);
  const times = Array.from({ length: CLUE_COUNT }, (_, i) => n.arriveAt + Math.floor((span * i) / CLUE_COUNT));
  const unlocked = n.revealed ? CLUE_COUNT : times.filter((t) => now >= t).length;
  return { times, unlocked: Math.max(1, unlocked) };
}

function leaderboard(n) {
  return n.members
    .map((mb) => ({ name: mb.name, points: n.guesses[mb.id]?.points || 0, solved: !!n.guesses[mb.id]?.solved }))
    .sort((a, b) => b.points - a.points);
}

// ---------- per-person view (this is where secrets are protected) ----------
function view(n, me) {
  const now = Date.now();
  tick(n, now);
  const isHost = me.id === n.hostId;
  const stage = stageOf(n);
  const nameOf = (id) => n.members.find((x) => x.id === id)?.name || 'Someone';

  const v = {
    id: n.id, code: n.code, title: n.title, now, arriveAt: n.arriveAt, startAt: n.startAt,
    stage, isHost, features: n.features, theme: n.theme,
    me: { id: me.id, name: me.name },
    hostName: nameOf(n.hostId),
    members: n.members.map((x) => ({ name: x.name, isHost: x.id === n.hostId, picked: !!n.picks[x.id], isMe: x.id === me.id })),
    pickCount: Object.keys(n.picks).length,
    myPick: publicMovie(movieById[n.picks[me.id]]),
  };

  if (n.features.snacks) {
    v.snacks = n.snacks.map((s) => ({ id: s.id, name: s.name, claimedBy: s.claimedBy ? nameOf(s.claimedBy) : null, mine: s.claimedBy === me.id }));
  }
  if (n.features.boardGames) {
    v.boardGames = n.boardGames
      .map((g) => ({ id: g.id, name: g.name, votes: g.votes.length, voters: g.votes.map(nameOf), mine: g.votes.includes(me.id) }))
      .sort((a, b) => b.votes - a.votes);
  }
  if (isHost) {
    v.settings = {
      services: n.services.map((s) => SERVICES[s]?.name || s),
      allowPaid: n.allowPaid, priceCap: n.priceCap,
    };
  }

  const winner = movieById[n.winner];
  if (stage !== 'planning') {
    v.drawMethod = n.drawMethod;
    const cs = clueState(n, now);
    const g = n.guesses[me.id] || { tries: [], points: 0, solved: false };
    v.guess = {
      available: !!winner,
      clues: winner ? clues(winner).slice(0, cs.unlocked) : [],
      clueTimes: cs.times, total: CLUE_COUNT,
      level: cs.unlocked, solved: g.solved, points: g.points,
      triedThisClue: g.tries.some((t) => t.level === cs.unlocked),
      lastTry: g.tries.length ? { ...g.tries[g.tries.length - 1], title: movieById[g.tries[g.tries.length - 1].movieId]?.title } : null,
      leaderboard: leaderboard(n),
    };
    // The host gets a heads-up about which app to have ready (and any cost).
    if (isHost && winner) {
      const acc = accessFor(winner, n) || { service: winner.subs[0] || 'prime', type: 'included', price: 0 };
      v.hostInfo = {
        serviceName: SERVICES[acc.service]?.name || acc.service,
        type: acc.type, price: acc.price,
        openUrl: SERVICES[acc.service]?.url(winner.title),
      };
    }
  }
  if (stage === 'showtime') {
    v.winner = publicMovie(winner);
    v.winnerVotes = n.winnerVotes;
    v.totalPicks = n.totalPicks;
  }
  return v;
}

// ---------- http helpers ----------
// The phone app (and its web preview) call the API from other addresses.
// Access is controlled by each person's secret token, not cookies, so this is safe.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const send = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS });
  res.end(JSON.stringify(obj));
};
const fail = (res, code, msg) => send(res, code, { error: msg });

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
  });
}

const cleanName = (s, max = 40) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, max);

function auth(night, token) {
  return night && night.members.find((x) => x.token === token);
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

function serveStatic(req, res, urlPath) {
  const rel = path.normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  let file = path.join(PUBLIC_DIR, rel || 'index.html');
  if (!file.startsWith(PUBLIC_DIR)) return fail(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) file = path.join(PUBLIC_DIR, 'index.html');
    fs.readFile(file, (e, buf) => {
      if (e) return fail(res, 404, 'Not found');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
}

// ---------- routes ----------
const VALID_CAPS = ['5', '12', 'any'];

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const body = req.method === 'POST' ? await readBody(req) : {};

  // Create a movie night (the creator becomes the host).
  if (req.method === 'POST' && parts[1] === 'nights' && parts.length === 2) {
    const hostName = cleanName(body.hostName);
    const arriveAt = Number(body.arriveAt), startAt = Number(body.startAt);
    if (!hostName) return fail(res, 400, 'Please enter your name.');
    if (!arriveAt || !startAt) return fail(res, 400, 'Please choose a date and times.');
    if (arriveAt >= startAt) return fail(res, 400, '"Arrive by" needs to be before the movie starts.');
    const services = (Array.isArray(body.services) ? body.services : []).filter((s) => SERVICES[s]);
    if (!services.length && !body.allowPaid) return fail(res, 400, 'Choose at least one streaming service (or allow paid movies).');
    const host = { id: rid(6), name: hostName, token: rid(18) };
    const n = {
      id: rid(6), code: newCode(), title: cleanName(body.title, 60) || 'Family Movie Night',
      hostId: host.id, members: [host], arriveAt, startAt, services,
      allowPaid: !!body.allowPaid, priceCap: VALID_CAPS.includes(String(body.priceCap)) ? String(body.priceCap) : '5',
      features: { snacks: body.features?.snacks !== false, boardGames: body.features?.boardGames !== false, games: body.features?.games !== false },
      theme: 'marquee',
      picks: {}, snacks: [], boardGames: [], guesses: {},
      drawn: false, revealed: false, createdAt: Date.now(),
    };
    for (const s of (Array.isArray(body.snackIdeas) ? body.snackIdeas : []).slice(0, 30)) {
      const name = cleanName(s, 50);
      if (name) n.snacks.push({ id: rid(5), name, claimedBy: null });
    }
    db.nights[n.id] = n; save();
    return send(res, 200, { nightId: n.id, token: host.token, code: n.code });
  }

  // Join with an invite code.
  if (req.method === 'POST' && parts[1] === 'join') {
    const code = String(body.code || '').trim().toUpperCase();
    const n = Object.values(db.nights).find((x) => x.code === code);
    if (!n) return fail(res, 404, 'We couldn\'t find a movie night with that code.');
    const name = cleanName(body.name);
    if (!name) return fail(res, 400, 'Please enter your name.');
    const mb = { id: rid(6), name, token: rid(18) };
    n.members.push(mb); save();
    return send(res, 200, { nightId: n.id, token: mb.token, code: n.code });
  }

  // Everything below is /api/nights/:id/...
  if (parts[1] !== 'nights' || !parts[2]) return fail(res, 404, 'Not found');
  const n = db.nights[parts[2]];
  const token = body.token || url.searchParams.get('token');
  const me = auth(n, token);
  if (!me) return fail(res, 401, 'This invite isn\'t valid on this device. Ask the host for the code.');
  const action = parts[3];
  const isHost = me.id === n.hostId;
  tick(n);

  if (req.method === 'GET' && !action) return send(res, 200, view(n, me));

  if (req.method === 'GET' && action === 'movies') {
    const list = MOVIES.filter((mv) => accessFor(mv, n)).map((mv) => {
      const pm = publicMovie(mv);
      if (isHost) { const a = accessFor(mv, n); pm.access = { serviceName: SERVICES[a.service].name, type: a.type, price: a.price }; }
      return pm;
    });
    return send(res, 200, { movies: list });
  }

  if (req.method !== 'POST') return fail(res, 404, 'Not found');
  const ok = () => { save(); send(res, 200, view(n, me)); };

  switch (action) {
    case 'pick': {
      if (n.drawn) return fail(res, 400, 'Picks are locked — the bucket has been drawn!');
      const mv = movieById[body.movieId];
      if (!mv || !accessFor(mv, n)) return fail(res, 400, 'That movie isn\'t available for this night.');
      n.picks[me.id] = mv.id; return ok();
    }
    case 'snack': {
      if (!n.features.snacks) return fail(res, 400, 'Snacks are turned off for this night.');
      if (body.op === 'add') {
        const name = cleanName(body.name, 50);
        if (!name) return fail(res, 400, 'Type a snack first.');
        n.snacks.push({ id: rid(5), name, claimedBy: body.claim ? me.id : null }); return ok();
      }
      const s = n.snacks.find((x) => x.id === body.id);
      if (!s) return fail(res, 404, 'Snack not found.');
      if (body.op === 'claim') { if (s.claimedBy && s.claimedBy !== me.id) return fail(res, 400, 'Someone already claimed that one.'); s.claimedBy = me.id; return ok(); }
      if (body.op === 'unclaim') { if (s.claimedBy === me.id) s.claimedBy = null; return ok(); }
      if (body.op === 'remove' && isHost) { n.snacks = n.snacks.filter((x) => x !== s); return ok(); }
      return fail(res, 400, 'Unknown snack action.');
    }
    case 'boardgame': {
      if (!n.features.boardGames) return fail(res, 400, 'Board games are turned off for this night.');
      if (body.op === 'add') {
        const name = cleanName(body.name, 50);
        if (!name) return fail(res, 400, 'Type a game first.');
        const existing = n.boardGames.find((g) => g.name.toLowerCase() === name.toLowerCase());
        if (existing) { if (!existing.votes.includes(me.id)) existing.votes.push(me.id); return ok(); }
        n.boardGames.push({ id: rid(5), name, votes: [me.id] }); return ok();
      }
      const g = n.boardGames.find((x) => x.id === body.id);
      if (!g) return fail(res, 404, 'Game not found.');
      if (body.op === 'vote') {
        g.votes = g.votes.includes(me.id) ? g.votes.filter((x) => x !== me.id) : [...g.votes, me.id];
        if (!g.votes.length) n.boardGames = n.boardGames.filter((x) => x !== g);
        return ok();
      }
      if (body.op === 'remove' && isHost) { n.boardGames = n.boardGames.filter((x) => x !== g); return ok(); }
      return fail(res, 400, 'Unknown game action.');
    }
    case 'guess': {
      if (stageOf(n) !== 'seating' || !n.winner) return fail(res, 400, 'Guessing is only open while doors are open.');
      const g = (n.guesses[me.id] ||= { tries: [], points: 0, solved: false });
      if (g.solved) return fail(res, 400, 'You already got it!');
      const { unlocked } = clueState(n, Date.now());
      if (g.tries.some((t) => t.level === unlocked)) return fail(res, 400, 'One guess per clue — wait for the next clue!');
      if (!movieById[body.movieId]) return fail(res, 400, 'Pick a movie to guess.');
      const correct = body.movieId === n.winner;
      g.tries.push({ level: unlocked, movieId: body.movieId, correct });
      if (correct) { g.solved = true; g.points = CLUE_COUNT + 1 - unlocked; }
      return ok();
    }
    case 'host': {
      if (!isHost) return fail(res, 403, 'Only the host can do that.');
      const now = Date.now();
      if (body.op === 'openDoors') {
        // Keep the same gap between arrival and showtime the host planned.
        const gap = Math.max(5 * 60 * 1000, n.startAt - n.arriveAt);
        n.arriveAt = now;
        n.startAt = now + gap;
        return ok();
      }
      if (body.op === 'startNow') { n.startAt = now; n.arriveAt = Math.min(n.arriveAt, now); return ok(); }
      if (body.op === 'chooseWinner') {
        // Only when nobody picked anything.
        if (n.winner) return fail(res, 400, 'A movie has already been drawn.');
        const mv = movieById[body.movieId];
        if (!mv || !accessFor(mv, n)) return fail(res, 400, 'That movie isn\'t available.');
        n.winner = mv.id; n.drawMethod = 'host'; n.winnerVotes = 0; return ok();
      }
      return fail(res, 400, 'Unknown host action.');
    }
    default:
      return fail(res, 404, 'Not found');
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/healthz') return send(res, 200, { ok: true });
  if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) { res.writeHead(204, CORS); return res.end(); }
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((e) => { console.error(e); fail(res, 500, 'Server error'); });
  } else {
    serveStatic(req, res, url.pathname);
  }
});

async function start() {
  store = await createStore({ databaseUrl: process.env.DATABASE_URL, file: DB_FILE });
  db = store.db;
  save = store.save;
  server.listen(PORT, () => console.log(`🎬 Good Reel Hunting running at http://localhost:${PORT} (saving to ${store.kind})`));
}

// Hosting services send SIGTERM before restarting — finish saving first.
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, async () => {
    try { await store?.flush(); } finally { process.exit(0); }
  });
}

start().catch((e) => { console.error('Could not start:', e.message); process.exit(1); });
