// Where movies come from.
//
// - With a TMDB key (env TMDB_API_KEY): real movies, real posters, and what's
//   actually on each streaming service right now (TMDB's watch-provider data,
//   powered by JustWatch). Rental prices are *estimated* from release date —
//   TMDB doesn't publish prices.
// - Without a key: the built-in sample catalog in data/catalog.js.
//
// Every movie returned has the same shape:
//   { id, title, year, rating, genre, runtime, blurb, poster,
//     access: { type: 'included'|'rent'|'buy', serviceName, price, estimated, url } }

const { MOVIES, SERVICES } = require('./data/catalog');

const RATINGS = ['G', 'PG', 'PG-13', 'R', 'NC-17'];
const rank = (r) => { const i = RATINGS.indexOf(r); return i < 0 ? -1 : i; };
const allowedRating = (rating, max) => !rating || rank(rating) <= rank(max || 'PG-13');
const capOf = (night) => (night.priceCap === 'any' ? Infinity : Number(night.priceCap));
const justWatch = (t) => `https://www.justwatch.com/us/search?q=${encodeURIComponent(t)}`;

// ---------------------------------------------------------------- sample mode
function sampleCatalog() {
  const byId = Object.fromEntries(MOVIES.map((m) => [m.id, m]));
  const access = (mv, night) => {
    const sub = mv.subs.find((s) => night.services.includes(s));
    if (sub) return { type: 'included', service: sub, serviceName: SERVICES[sub].name, price: 0, url: SERVICES[sub].url(mv.title) };
    if (!night.allowPaid) return null;
    const opt = mv.paid.filter((p) => p.price <= capOf(night)).sort((a, b) => a.price - b.price)[0];
    return opt ? { type: opt.type, service: opt.service, serviceName: SERVICES[opt.service].name, price: opt.price, url: SERVICES[opt.service].url(mv.title) } : null;
  };
  const full = (mv, night) => {
    const a = access(mv, night);
    if (!a || !allowedRating(mv.rating, night.maxRating)) return null;
    const { subs, paid, ...rest } = mv; // eslint-disable-line no-unused-vars
    return { ...rest, poster: null, access: a };
  };
  return {
    mode: 'sample',
    async list(night, { q = '' } = {}) {
      const term = q.trim().toLowerCase();
      const movies = MOVIES
        .filter((mv) => !term || mv.title.toLowerCase().includes(term) || mv.genre.toLowerCase().includes(term))
        .map((mv) => full(mv, night)).filter(Boolean);
      return { movies, more: false };
    },
    async get(night, id) { return byId[id] ? full(byId[id], night) : null; },
    async lookup(id) { const mv = byId[id]; return mv ? { id: mv.id, title: mv.title } : null; },
  };
}

// ------------------------------------------------------------------ TMDB mode
function tmdbCatalog({ apiKey, region = 'US', baseUrl = 'https://api.themoviedb.org/3' }) {
  const bearer = apiKey.length > 60; // the long "Read Access Token" vs the short "API Key"
  const cache = new Map();

  async function call(path, params = {}, ttlMs = 6 * 3600e3) {
    const url = new URL(baseUrl + path);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') url.searchParams.set(k, v);
    if (!bearer) url.searchParams.set('api_key', apiKey);
    const key = url.toString();
    const hit = cache.get(key);
    if (hit && hit.exp > Date.now()) return hit.val;
    const r = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${apiKey}` } : {} });
    if (!r.ok) throw new Error(`TMDB ${r.status} for ${path}`);
    const val = await r.json();
    cache.set(key, { exp: Date.now() + ttlMs, val });
    if (cache.size > 5000) cache.delete(cache.keys().next().value);
    return val;
  }

  // Which TMDB provider ids belong to each of our services (matched by name,
  // so it keeps working if TMDB adds or renumbers providers).
  const SUB_NAMES = {
    netflix: /^netflix$/i,
    prime: /^amazon prime video$/i,
    disney: /^disney ?(plus|\+)$/i,
    hulu: /^hulu$/i,
    max: /^(hbo )?max$/i,
    appletv: /^apple tv( ?(plus|\+))?$/i,
    peacock: /^peacock/i,
    paramount: /^paramount ?(plus|\+)/i,
  };
  const STORE_NAMES = { prime: /^amazon video$/i, appletv: /^apple tv( store)?$/i };
  async function providerMap() {
    const data = await call('/watch/providers/movie', { watch_region: region }, 24 * 3600e3);
    const subs = {}, stores = {};
    for (const p of data.results || []) {
      for (const [k, re] of Object.entries(SUB_NAMES)) if (re.test(p.provider_name)) (subs[k] ||= []).push(p.provider_id);
      for (const [k, re] of Object.entries(STORE_NAMES)) if (re.test(p.provider_name)) (stores[k] ||= []).push(p.provider_id);
    }
    if (!stores.prime) stores.prime = [10];
    if (!stores.appletv) stores.appletv = [2];
    return { subs, stores };
  }
  async function genres() {
    const data = await call('/genre/movie/list', {}, 24 * 3600e3);
    return Object.fromEntries((data.genres || []).map((g) => [g.id, g.name]));
  }

  const ageDays = (date) => (date ? (Date.now() - new Date(date).getTime()) / 864e5 : 9999);
  // TMDB has no prices, so estimate from how new the movie is.
  const estRent = (date) => (ageDays(date) < 90 ? 19.99 : ageDays(date) < 365 ? 5.99 : 3.99);
  const estBuy = (date) => (ageDays(date) < 365 ? 24.99 : 14.99);
  const urlFor = (serviceKey, title) => (SERVICES[serviceKey] ? SERVICES[serviceKey].url(title) : justWatch(title));

  const base = (m, genreNames) => ({
    id: `tmdb-${m.id}`,
    title: m.title,
    year: m.release_date ? Number(m.release_date.slice(0, 4)) : null,
    rating: null,
    genre: (m.genres ? m.genres[0]?.name : genreNames?.[m.genre_ids?.[0]]) || 'Movie',
    runtime: m.runtime || null,
    blurb: m.overview || '',
    poster: m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null,
  });

  // Full details + exact availability for one movie.
  async function details(tmdbId) {
    return call(`/movie/${tmdbId}`, { append_to_response: 'release_dates,watch/providers' });
  }
  function certification(d) {
    const rel = (d.release_dates?.results || []).find((r) => r.iso_3166_1 === 'US');
    const c = (rel?.release_dates || []).map((x) => x.certification).find((x) => x && RATINGS.includes(x));
    return c || null;
  }
  async function accessFromDetails(d, night) {
    const { subs } = await providerMap();
    const wp = d['watch/providers']?.results?.[region] || {};
    for (const p of wp.flatrate || []) {
      const key = night.services.find((s) => (subs[s] || []).includes(p.provider_id));
      if (key) return { type: 'included', service: key, serviceName: SERVICES[key].name, price: 0, url: urlFor(key, d.title) };
    }
    if (!night.allowPaid) return null;
    const opts = [];
    for (const [type, est] of [['rent', estRent], ['buy', estBuy]]) {
      for (const p of wp[type] || []) {
        const key = Object.entries(STORE_NAMES).find(([, re]) => re.test(p.provider_name))?.[0];
        opts.push({ type, service: key || null, serviceName: p.provider_name, price: est(d.release_date), estimated: true, url: urlFor(key, d.title) });
      }
    }
    // Prefer the cheapest; among equal prices prefer Amazon / Apple.
    opts.sort((a, b) => a.price - b.price || (b.service ? 1 : 0) - (a.service ? 1 : 0));
    return opts.find((o) => o.price <= capOf(night)) || null;
  }
  async function get(night, id) {
    const tmdbId = String(id).replace(/^tmdb-/, '');
    if (!/^\d+$/.test(tmdbId)) return null;
    let d;
    try { d = await details(tmdbId); } catch { return null; }
    const rating = certification(d);
    if (!allowedRating(rating, night.maxRating)) return null;
    const access = await accessFromDetails(d, night);
    if (!access) return null;
    return { ...base(d), rating, access };
  }

  async function list(night, { q = '', page = 1 } = {}) {
    const genreNames = await genres();
    const term = q.trim();
    if (term) {
      // Search all of TMDB, then keep only movies this host can actually play.
      const res = await call('/search/movie', { query: term, include_adult: 'false', region, page: 1 });
      const top = (res.results || []).slice(0, 12);
      const found = await Promise.all(top.map((m) => get(night, `tmdb-${m.id}`).catch(() => null)));
      return { movies: found.filter(Boolean), more: false };
    }
    const { subs, stores } = await providerMap();
    const common = {
      sort_by: 'popularity.desc', include_adult: 'false', watch_region: region, page,
      certification_country: 'US', 'certification.lte': night.maxRating || 'PG-13', 'vote_count.gte': 50,
    };
    const subIds = night.services.flatMap((s) => subs[s] || []);
    const out = [], seen = new Set();
    let more = false;
    const add = (res, access) => {
      more = more || (res.page < Math.min(res.total_pages || 1, 10));
      for (const m of res.results || []) {
        const id = `tmdb-${m.id}`;
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({ ...base(m, genreNames), access: typeof access === 'function' ? access(m) : access });
      }
    };
    if (subIds.length) {
      add(await call('/discover/movie', { ...common, with_watch_providers: subIds.join('|'), with_watch_monetization_types: 'flatrate' }), { type: 'included', price: 0 });
    }
    if (night.allowPaid) {
      // Rough price filter by age (matches the estimates above).
      const cap = capOf(night);
      const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
      const lte = cap < 5.99 ? day(365) : cap < 19.99 ? day(90) : undefined;
      const storeIds = [...stores.prime, ...stores.appletv];
      add(await call('/discover/movie', { ...common, 'release_date.lte': lte, with_watch_providers: storeIds.join('|'), with_watch_monetization_types: 'rent' }),
        (m) => ({ type: 'rent', price: estRent(m.release_date), estimated: true }));
    }
    return { movies: out, more };
  }

  async function lookup(id) {
    const tmdbId = String(id).replace(/^tmdb-/, '');
    if (!/^\d+$/.test(tmdbId)) return null;
    try { const d = await details(tmdbId); return { id: `tmdb-${d.id}`, title: d.title }; } catch { return null; }
  }

  return { mode: 'tmdb', list, get, lookup };
}

function createCatalog() {
  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) return sampleCatalog();
  return tmdbCatalog({ apiKey: key, region: process.env.TMDB_REGION || 'US', baseUrl: process.env.TMDB_BASE_URL || undefined });
}

module.exports = { createCatalog, sampleCatalog, RATINGS };
