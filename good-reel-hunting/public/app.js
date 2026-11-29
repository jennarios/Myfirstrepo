// Good Reel Hunting — front end (plain JavaScript, no build step)

const app = document.getElementById('app');
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SERVICE_OPTIONS = [
  ['netflix', 'Netflix'], ['prime', 'Prime Video'], ['disney', 'Disney+'], ['hulu', 'Hulu'],
  ['max', 'Max'], ['appletv', 'Apple TV'], ['peacock', 'Peacock'], ['paramount', 'Paramount+'],
];
const SNACK_IDEAS = ['Popcorn', 'Candy', 'Pizza', 'Nachos', 'Soda', 'Cookies', 'Pretzels', 'Ice cream'];

// ---------- local memory of which nights this device has joined ----------
const local = {
  read() { try { return JSON.parse(localStorage.getItem('reelnight') || '{}'); } catch { return {}; } },
  write(v) { try { localStorage.setItem('reelnight', JSON.stringify(v)); } catch { /* private mode */ } },
  nights() { return this.read().nights || {}; },
  saveNight(id, info) { const d = this.read(); d.nights = { ...(d.nights || {}), [id]: { ...(d.nights || {})[id], ...info } }; this.write(d); },
};

async function api(path, body) {
  const opts = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
  const r = await fetch(path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 2600);
}

// ---------- poster art (generated, since the sample catalog has no images) ----------
function hue(str) { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function posterStyle(mv) {
  const h = hue(mv.id);
  return `--poster-bg: linear-gradient(160deg, hsl(${h} 55% 38%), hsl(${(h + 40) % 360} 60% 16%) 75%)`;
}
const metaLine = (mv) => [mv.year, mv.rating, mv.runtime && `${mv.runtime}m`].filter(Boolean).join(' · ');
const money = (a) => `${a.estimated ? '~' : ''}$${a.price}`;
const moneyWords = (a) => `${a.estimated ? 'about ' : ''}$${a.price}`;
function poster(mv, { selected = false, badge = '', big = false, attrs = '' } = {}) {
  // Real poster art when we have it; otherwise a generated card. If the image fails, fall back.
  const img = mv.poster ? `<img class="p-img" src="${esc(mv.poster)}" alt="" loading="lazy" onerror="this.parentElement.classList.remove('has-img');this.remove()">` : '';
  return `<button class="poster${selected ? ' selected' : ''}${big ? ' big' : ''}${img ? ' has-img' : ''}" style="${posterStyle(mv)}" ${attrs}>
    ${img}
    ${badge ? `<span class="p-badge">${esc(badge)}</span>` : ''}
    <span class="p-genre">${esc(mv.genre)}</span>
    <span><span class="p-title">${esc(mv.title)}</span>
    <span class="p-meta" style="display:block">${esc(metaLine(mv))}</span></span>
  </button>`;
}

// ---------- formatting ----------
const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtDay = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
const pad = (n) => String(n).padStart(2, '0');

// ---------- themes ----------
// Each theme has its own look (styles.css) and a few words of its own.
const THEMES = {
  marquee: { name: 'Marquee', desc: 'Light bulbs & velvet', swatch: ['#a8141c', '#f4b63f', '#120d0b'],
    labels: { planning: 'Coming Soon', seating: 'Now Seating', previews: 'Previews', showtime: 'Now Showing' }, reveal: 'The movie is…' },
  tapes: { name: 'TAPES', desc: 'VHS night', swatch: ['#ff2e88', '#19e3e3', '#0a0a0f'],
    labels: { planning: 'Rewinding', seating: 'Tracking', previews: 'Cue', showtime: '▶ Play' }, reveal: 'Now playing…' },
  storybook: { name: 'Storybook', desc: 'Pastel & symmetrical', swatch: ['#e7889c', '#8fc7b8', '#f4e6d3'],
    labels: { planning: 'Chapter One', seating: 'Chapter Two', previews: 'Chapter Three', showtime: 'The Feature' }, reveal: 'And now, presenting…' },
  twist: { name: 'Plot Twist', desc: 'Moody & mysterious', swatch: ['#34504a', '#c9b27a', '#0d1311'],
    labels: { planning: "Something's Coming", seating: "They're Arriving", previews: "Don't Look Back", showtime: 'The Twist' }, reveal: 'The twist is…' },
};
const themeOf = (v) => THEMES[v?.theme] || THEMES.marquee;
function applyTheme(name) { document.body.dataset.theme = THEMES[name] ? name : 'marquee'; }
const themePicker = (current, name = 'theme') => `<div class="theme-grid">${Object.entries(THEMES).map(([k, th]) => `
  <label class="theme-opt"><input type="radio" name="${name}" value="${k}" ${k === current ? 'checked' : ''}>
    <span class="theme-card"><span class="theme-sw">${th.swatch.map((c) => `<i style="background:${c}"></i>`).join('')}</span><strong>${th.name}</strong><small>${th.desc}</small></span></label>`).join('')}</div>`;

// ---------- the 10-second countdown before the reveal (film-leader style) ----------
let leaderTick = null;
function finalCountdown(v, now) {
  const left = v.startAt - now;
  const n = v.stage === 'seating' && left > 0 && left <= 10000 ? Math.ceil(left / 1000) : null;
  let el = $('#leader');
  if (!n) { el?.remove(); leaderTick = null; return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'leader';
    el.className = 'leader';
    el.setAttribute('role', 'timer');
    el.innerHTML = `<div class="leader-ring"><div class="leader-sweep"></div><div class="leader-cross"></div><div class="leader-num"></div></div><p class="leader-text">${esc(themeOf(v).reveal)}</p>`;
    document.body.appendChild(el);
  }
  if (n !== leaderTick) {
    leaderTick = n;
    $('.leader-num', el).textContent = n;
    const sweep = $('.leader-sweep', el);
    sweep.style.animation = 'none'; void sweep.offsetWidth; sweep.style.animation = '';
    if (navigator.vibrate) navigator.vibrate(n <= 3 ? 120 : 40);
  }
}

function countdownParts(target, now) {
  let diff = Math.max(0, target - now);
  const dd = Math.floor(diff / 864e5); diff -= dd * 864e5;
  const hh = Math.floor(diff / 36e5); diff -= hh * 36e5;
  const mm = Math.floor(diff / 6e4); diff -= mm * 6e4;
  return { dd, hh, mm, ss: Math.floor(diff / 1e3) };
}

// ---------- router ----------
let cleanup = () => {};
function route() {
  cleanup(); cleanup = () => {};
  document.body.dataset.stage = 'planning';
  document.body.classList.remove('tv-mode');
  applyTheme('marquee');
  $('#leader')?.remove();
  // good-reel-hunting.onrender.com/tv is the easy address to type on a TV.
  if (location.pathname.replace(/\/$/, '') === '/tv' && !location.hash) { history.replaceState(null, '', '/#/tv'); }
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('/');
  window.scrollTo(0, 0);
  if (page === 'host') return renderHost();
  if (page === 'join') return renderJoin(arg || '');
  if (page === 'night' && arg) return renderNight(arg);
  if (page === 'tv') return arg ? renderTv(arg.toUpperCase()) : renderTvEntry();
  return renderHome();
}
window.addEventListener('hashchange', route);

const logo = (tag = 'Family Movie Night') => `
  <header class="marquee logo">
    <h1 class="word"><span class="w1">Good Reel</span><span class="w2">Hunting</span></h1>
    <div class="tag">${esc(tag)}</div>
  </header>`;

// ---------- home ----------
function renderHome() {
  const nights = Object.entries(local.nights());
  app.innerHTML = `
    <div class="stack">
      ${logo()}
      <p class="center muted" style="margin-top:22px">Everyone drops a secret pick in the bucket.<br>Count down together. Reveal it at showtime.</p>
      <a class="btn btn-gold btn-block" href="#/host">🎬 Host a movie night</a>
      <a class="btn btn-ghost btn-block" href="#/join">🎟️ I have an invite code</a>
      ${nights.length ? `
        <div class="divider">Your movie nights</div>
        <ul class="list card">
          ${nights.map(([id, n]) => `
            <li><div class="grow"><div class="name">${esc(n.title || 'Movie night')}</div>
              <div class="sub">${n.startAt ? `${fmtDay(n.startAt)} · ${fmtTime(n.startAt)}` : ''} ${n.isHost ? '· You\'re hosting' : ''}</div></div>
              <a class="btn btn-small btn-red" href="#/night/${esc(id)}">Open</a></li>`).join('')}
        </ul>` : ''}
    </div>`;
}

// ---------- host setup ----------
function renderHost() {
  const d = new Date();
  const daysToFri = (5 - d.getDay() + 7) % 7 || 7;
  const fri = new Date(d.getFullYear(), d.getMonth(), d.getDate() + daysToFri);
  const iso = `${fri.getFullYear()}-${pad(fri.getMonth() + 1)}-${pad(fri.getDate())}`;
  app.innerHTML = `
    <button class="back" onclick="location.hash='#/'">← Back</button>
    <form id="hostForm" class="stack">
      <h2>Set up movie night</h2>
      <div class="card stack">
        <label class="field"><span>Your name</span><input type="text" name="hostName" maxlength="40" placeholder="e.g. Mom" required></label>
        <label class="field"><span>Name this night</span><input type="text" name="title" maxlength="60" value="Friday Movie Night"></label>
        <label class="field"><span>Date</span><input type="date" name="date" value="${iso}" required></label>
        <div class="row">
          <label class="field grow"><span>Arrive by</span><input type="time" name="arrive" value="16:30" required></label>
          <label class="field grow"><span>Movie starts</span><input type="time" name="start" value="18:00" required></label>
        </div>
        <p class="small muted">The countdown runs to the arrival time, then to showtime. While everyone's at the house, the app has games and the "guess the movie" challenge.</p>
      </div>

      <div class="card stack">
        <h3>Your streaming services</h3>
        <p class="small muted">Guests only see movies <em>you</em> can play. They never see which app a movie is on.</p>
        <div class="chips">
          ${SERVICE_OPTIONS.map(([k, label]) => `<label class="chip"><input type="checkbox" name="services" value="${k}"><span>${label}</span></label>`).join('')}
        </div>
      </div>

      <div class="card stack">
        <label class="toggle"><input type="checkbox" name="allowPaid" id="allowPaid"><span class="sw"></span><span><strong>Allow movies that cost extra</strong><br><span class="small muted">Rentals or purchases on top of your subscriptions</span></span></label>
        <div id="capBox" class="hidden stack">
          <p class="small muted">If a paid movie wins, how much are you willing to spend?</p>
          <div class="chips">
            <label class="chip"><input type="radio" name="priceCap" value="5" checked><span>Up to $5</span></label>
            <label class="chip"><input type="radio" name="priceCap" value="12"><span>Up to $12</span></label>
            <label class="chip"><input type="radio" name="priceCap" value="any"><span>Any price (up to ~$25)</span></label>
          </div>
          <p class="small muted">Guests still won't see prices — only you will, if a paid movie wins. Rentals need an Amazon or Apple account.</p>
        </div>
      </div>

      <div class="card stack">
        <h3>Pick a theme</h3>
        <p class="small muted">Everyone's phone (and the TV) will match.</p>
        ${themePicker('marquee')}
      </div>

      <div class="card stack">
        <h3>Highest rating allowed</h3>
        <p class="small muted">Movies rated above this won't show up for anyone.</p>
        <div class="chips">
          ${['G', 'PG', 'PG-13', 'R'].map((r) => `<label class="chip"><input type="radio" name="maxRating" value="${r}" ${r === 'PG-13' ? 'checked' : ''}><span>${r}</span></label>`).join('')}
        </div>
      </div>

      <div class="card stack">
        <h3>Extras</h3>
        <label class="toggle"><input type="checkbox" name="snacks" checked><span class="sw"></span><span><strong>Snack sign-up</strong><br><span class="small muted">People claim what they'll bring</span></span></label>
        <div id="snackBox" class="stack">
          <p class="small muted">Starter snack ideas (tap to remove any — guests can add more):</p>
          <div class="chips">${SNACK_IDEAS.map((s) => `<label class="chip"><input type="checkbox" name="snackIdeas" value="${s}" checked><span>${s}</span></label>`).join('')}</div>
        </div>
        <label class="toggle"><input type="checkbox" name="boardGames" checked><span class="sw"></span><span><strong>Board game vote</strong><br><span class="small muted">Suggest games, everyone votes</span></span></label>
        <label class="toggle"><input type="checkbox" name="games" checked><span class="sw"></span><span><strong>Party games</strong><br><span class="small muted">Forehead Flicks and Guess the Movie</span></span></label>
      </div>

      <button class="btn btn-gold btn-block" type="submit">Create movie night →</button>
    </form>`;

  const f = $('#hostForm');
  $('#allowPaid').addEventListener('change', (e) => $('#capBox').classList.toggle('hidden', !e.target.checked));
  $$('input[name=theme]', f).forEach((r) => r.addEventListener('change', () => applyTheme(r.value)));
  f.snacks.addEventListener('change', (e) => $('#snackBox').classList.toggle('hidden', !e.target.checked));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const arriveAt = new Date(`${f.date.value}T${f.arrive.value}`).getTime();
    const startAt = new Date(`${f.date.value}T${f.start.value}`).getTime();
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      const r = await api('/api/nights', {
        hostName: f.hostName.value, title: f.title.value, arriveAt, startAt,
        services: $$('input[name=services]:checked', f).map((i) => i.value),
        allowPaid: f.allowPaid.checked,
        priceCap: ($('input[name=priceCap]:checked', f) || {}).value,
        maxRating: ($('input[name=maxRating]:checked', f) || {}).value,
        theme: ($('input[name=theme]:checked', f) || {}).value,
        features: { snacks: f.snacks.checked, boardGames: f.boardGames.checked, games: f.games.checked },
        snackIdeas: f.snacks.checked ? $$('input[name=snackIdeas]:checked', f).map((i) => i.value) : [],
      });
      local.saveNight(r.nightId, { token: r.token, title: f.title.value, startAt, isHost: true });
      sessionStorage.setItem('justCreated', r.nightId);
      location.hash = `#/night/${r.nightId}`;
    } catch (err) { toast(err.message, true); btn.disabled = false; }
  });
}

// ---------- join ----------
function renderJoin(code) {
  app.innerHTML = `
    <button class="back" onclick="location.hash='#/'">← Back</button>
    <div class="stack">
      ${logo("You're invited")}
      <form id="joinForm" class="card stack" style="margin-top:22px">
        <label class="field"><span>Invite code</span><input class="code-input" type="text" name="code" maxlength="6" value="${esc(code)}" autocomplete="off" required></label>
        <label class="field"><span>Your name</span><input type="text" name="name" maxlength="40" placeholder="e.g. Grandpa Joe" required></label>
        <button class="btn btn-gold btn-block" type="submit">Get my ticket 🎟️</button>
      </form>
    </div>`;
  const f = $('#joinForm');
  (code ? f.name : f.code).focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api('/api/join', { code: f.code.value, name: f.name.value });
      local.saveNight(r.nightId, { token: r.token });
      location.hash = `#/night/${r.nightId}`;
    } catch (err) { toast(err.message, true); }
  });
}

// ---------- the movie night page ----------
const TABS = [
  { id: 'movie', ic: '🎬', label: 'Movie' },
  { id: 'snacks', ic: '🍿', label: 'Snacks', feature: 'snacks' },
  { id: 'board', ic: '🎲', label: 'Board games', feature: 'boardGames' },
  { id: 'games', ic: '🎉', label: 'Games', feature: 'games' },
  { id: 'family', ic: '👪', label: 'Family' },
];

function renderNight(id) {
  const saved = local.nights()[id];
  if (!saved?.token) {
    app.innerHTML = `<div class="stack">${logo()}<div class="card center stack" style="margin-top:22px"><p>This device hasn't joined this movie night yet.</p><a class="btn btn-gold" href="#/join">Enter an invite code</a></div></div>`;
    return;
  }
  const S = { id, token: saved.token, v: null, tab: sessionStorage.getItem('justCreated') === id ? 'family' : 'movie', movies: null, q: '', offset: 0, lastJson: '', pending: false };
  sessionStorage.removeItem('justCreated');
  let alive = true;

  app.innerHTML = `<section class="marquee hero" id="hero"></section><div id="panel" style="margin-top:22px"></div><nav class="tabs"><div class="tabs-inner" id="tabs"></div></nav>`;
  const panel = $('#panel');

  async function load() {
    try {
      const v = await api(`/api/nights/${id}?token=${encodeURIComponent(S.token)}`);
      apply(v);
    } catch (err) { if (alive) toast(err.message, true); }
  }
  function apply(v) {
    S.offset = v.now - Date.now();
    const json = JSON.stringify({ ...v, now: 0 });
    const stageChanged = S.v && S.v.stage !== v.stage;
    S.v = v;
    applyTheme(v.theme);
    local.saveNight(id, { title: v.title, startAt: v.startAt, isHost: v.isHost });
    if (stageChanged) { S.movies = null; S.q = ''; if (v.stage !== 'planning') S.tab = 'movie'; }
    if (!S.guideChecked) {
      S.guideChecked = true;
      if (!local.nights()[id]?.seenGuide && v.stage !== 'showtime') setTimeout(() => openGuide(), 300);
    }
    if (json !== S.lastJson) {
      S.lastJson = json;
      // Don't yank the page out from under someone who is typing.
      if (panel.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') S.pending = true;
      else renderPanel();
      renderTabs();
    }
    renderHero();
  }
  async function act(path, body) {
    try { apply(await api(`/api/nights/${id}/${path}`, { token: S.token, ...body })); return true; }
    catch (err) { toast(err.message, true); return false; }
  }
  // Movies come from the server (real movie database or sample list), a page at a time.
  const fetchMovies = (q = '', page = 1) => api(`/api/nights/${id}/movies?token=${encodeURIComponent(S.token)}&q=${encodeURIComponent(q)}&page=${page}`);
  async function movies() {
    if (!S.movies) S.movies = (await fetchMovies()).movies;
    return S.movies;
  }
  const known = new Map(); // id -> movie, for anything we've shown
  const remember = (list) => { list.forEach((m) => known.set(m.id, m)); return list; };
  let browseSeq = 0;
  async function loadBrowse(reset) {
    const seq = ++browseSeq;
    const page = reset ? 1 : (S.browse?.page || 1) + 1;
    if (reset) S.browse = { q: S.q, list: null, page: 1, more: false };
    S.browse.loading = true; drawGrid();
    try {
      const r = await fetchMovies(S.q.trim(), page);
      if (seq !== browseSeq) return;
      S.browse = { q: S.q, list: [...(reset ? [] : S.browse.list || []), ...remember(r.movies)], page, more: r.more, loading: false };
    } catch (err) { if (seq === browseSeq) { S.browse.loading = false; toast(err.message, true); } }
    drawGrid();
  }
  let searchTimer;
  const debounce = (fn) => { clearTimeout(searchTimer); searchTimer = setTimeout(fn, 350); };
  const credit = () => (S.v?.catalog === 'tmdb' ? '<p class="small muted center credit">Movie data &amp; posters from TMDB · streaming info from JustWatch.<br>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>' : '');

  // ----- hero / countdown -----
  function displayStage(v, now) {
    if (v.stage === 'showtime') return 'showtime';
    if (v.stage === 'seating') return v.startAt - now <= 10 * 60 * 1000 ? 'previews' : 'seating';
    return 'planning';
  }
  function renderHero() {
    const v = S.v; if (!v) return;
    const now = Date.now() + S.offset;
    const st = displayStage(v, now);
    document.body.dataset.stage = st;
    finalCountdown(v, now);
    const target = st === 'planning' ? v.arriveAt : v.startAt;
    let diff = Math.max(0, target - now);
    const dd = Math.floor(diff / 864e5); diff -= dd * 864e5;
    const hh = Math.floor(diff / 36e5); diff -= hh * 36e5;
    const mm = Math.floor(diff / 6e4); diff -= mm * 6e4;
    const ss = Math.floor(diff / 1e3);
    const labels = themeOf(v).labels;
    const countLabel = { planning: 'Doors open in', seating: 'Showtime in', previews: 'Find your seat! Showtime in', showtime: '' }[st];
    const order = ['planning', 'seating', 'previews', 'showtime'];
    const idx = order.indexOf(st);
    $('#hero').innerHTML = `
      <div class="stage-label">${labels[st]}</div>
      <h1 class="night-title">${esc(v.title)}</h1>
      ${st === 'showtime' ? `<div class="count-label">🍿 Lights down — enjoy the show 🍿</div>` : `
        <div class="count-label">${countLabel}</div>
        <div class="clock">
          ${dd ? `<div class="unit"><b>${dd}</b><small>days</small></div>` : ''}
          <div class="unit"><b>${pad(hh)}</b><small>hrs</small></div>
          <div class="unit"><b>${pad(mm)}</b><small>min</small></div>
          <div class="unit"><b>${pad(ss)}</b><small>sec</small></div>
        </div>`}
      <div class="times">${fmtDay(v.startAt)} · Arrive by <strong>${fmtTime(v.arriveAt)}</strong> · Movie at <strong>${fmtTime(v.startAt)}</strong></div>
      <div class="stages">${['Planning', 'Doors open', 'Previews', 'Showtime'].map((l, i) => `<div class="${i <= idx ? 'on' : ''}">${l}</div>`).join('')}</div>`;
    // The clock passed a milestone — ask the server to move things along.
    if ((v.stage === 'planning' && now >= v.arriveAt) || (v.stage === 'seating' && now >= v.startAt)) {
      if (!S.bumping) { S.bumping = true; load().finally(() => { S.bumping = false; }); }
    }
  }

  // ----- tabs -----
  function renderTabs() {
    const v = S.v;
    const tabs = TABS.filter((t) => !t.feature || v.features[t.feature]);
    if (!tabs.some((t) => t.id === S.tab)) S.tab = 'movie';
    $('#tabs').innerHTML = tabs.map((t) => `<button class="tab${t.id === S.tab ? ' on' : ''}" data-tab="${t.id}"><span class="ic">${t.ic}</span>${t.label}</button>`).join('');
    $$('#tabs .tab').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; S.q = ''; renderTabs(); renderPanel(); }));
  }

  function renderPanel() {
    S.pending = false;
    const v = S.v; if (!v) return;
    const fn = { movie: v.stage === 'planning' ? panelPick : v.stage === 'seating' ? panelGuess : panelReveal, snacks: panelSnacks, board: panelBoard, games: panelGames, family: panelFamily }[S.tab];
    fn();
  }
  panel.addEventListener('focusout', () => setTimeout(() => { if (S.pending && !panel.contains(document.activeElement)) renderPanel(); }, 150));

  // ----- movie: secret pick -----
  async function panelPick() {
    const v = S.v;
    panel.innerHTML = `
      <div class="stack">
        <div class="ticket">
          <div class="kicker">The secret bucket</div>
          <div class="big">${v.pickCount} / ${v.members.length}</div>
          <div>${v.pickCount === v.members.length ? 'Everyone has picked!' : 'people have dropped in a pick'}</div>
        </div>
        ${checklist()}
        ${v.myPick ? `
          <div class="card stack">
            <h3>Your secret pick</h3>
            <div class="row"><div style="width:110px;flex:none">${poster(v.myPick, { selected: true })}</div>
              <div class="grow"><p class="small muted">Only you can see this. You can change it until doors open at ${fmtTime(v.arriveAt)}.</p>
              <p class="small muted">If someone else picks the same movie, it jumps to the top!</p></div></div>
          </div>` : `<div class="notice">Pick the movie <strong>you</strong> want to watch. Nobody else will see your choice — at showtime the bucket is drawn.</div>`}
        <input type="search" id="q" placeholder="Search any movie…" value="${esc(S.q)}" aria-label="Search movies">
        <div class="grid" id="grid"><p class="muted">Loading movies…</p></div>
        <div id="more"></div>
        ${credit()}
      </div>`;
    $('#q').addEventListener('input', (e) => { S.q = e.target.value; debounce(() => loadBrowse(true)); });
    if (S.browse?.list && S.browse.q === S.q) drawGrid(); else loadBrowse(true);
  }
  function drawGrid() {
    const grid = $('#grid'); if (!grid || !S.browse) return;
    const list = S.browse.list;
    if (!list) { grid.innerHTML = '<p class="muted">Loading movies…</p>'; return; }
    grid.innerHTML = list.length ? list.map((mv) => {
      const badge = S.v.isHost && mv.access && mv.access.type !== 'included' ? money(mv.access) : '';
      return poster(mv, { selected: S.v.myPick?.id === mv.id, badge, attrs: `data-pick="${esc(mv.id)}" aria-label="Pick ${esc(mv.title)}"` });
    }).join('') : `<p class="muted">${S.q.trim() ? 'No movies you can watch match that search.' : 'No movies found for your services.'}</p>`;
    $$('[data-pick]', grid).forEach((b) => b.addEventListener('click', () => openPickSheet(known.get(b.dataset.pick))));
    const more = $('#more');
    if (more) {
      more.innerHTML = S.browse.loading && list.length ? '<p class="muted center">Loading…</p>' : S.browse.more ? '<button class="btn btn-ghost btn-block" id="loadMore">Show more movies</button>' : '';
      $('#loadMore')?.addEventListener('click', () => loadBrowse(false));
    }
  }
  function openPickSheet(mv) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `
      <div class="ov-top"><button class="back" data-x>✕ Close</button><span></span></div>
      <div style="flex:1;overflow:auto;padding-top:12px" class="stack">
        ${poster(mv, { big: true, attrs: 'tabindex="-1"' })}
        <div><h2>${esc(mv.title)}</h2><p class="small muted">${esc([metaLine(mv), mv.genre].filter(Boolean).join(' · '))}</p></div>
        <p>${esc(mv.blurb)}</p>
        ${S.v.isHost && mv.access ? `<p class="small muted">Host-only: ${mv.access.type === 'included' ? `included with ${mv.access.serviceName ? esc(mv.access.serviceName) : 'your services'}` : `${mv.access.type} for ${moneyWords(mv.access)}${mv.access.serviceName ? ` on ${esc(mv.access.serviceName)}` : ''}`}</p>` : ''}
      </div>
      <button class="btn btn-gold btn-block" data-go>Drop it in the bucket 🎟️</button>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    $('[data-x]', ov).addEventListener('click', close);
    $('[data-go]', ov).addEventListener('click', async () => {
      if (await act('pick', { movieId: mv.id })) { close(); if (local.nights()[id]?.flowDone) toast('Your secret pick is in! 🤫'); else setTimeout(() => upNext('pick'), 400); }
    });
  }

  // ----- movie: guess the movie (while doors are open) -----
  async function panelGuess() {
    const v = S.v, g = v.guess;
    const host = v.isHost && v.hostInfo ? `
      <div class="notice"><strong>Host heads-up:</strong> tonight's movie is on <strong>${esc(v.hostInfo.serviceName)}</strong>${v.hostInfo.type !== 'included' ? ` — it's a <strong>${v.hostInfo.type} for ${moneyWords(v.hostInfo)}</strong>` : ''}. Get that app open on the TV! (We won't tell you which movie.)</div>` : '';
    if (!g.available) {
      panel.innerHTML = `<div class="stack">${host}<div class="card stack center"><h3>Nobody picked a movie!</h3>
        ${v.isHost ? '<p class="muted">As the host, choose one for tonight:</p><input type="search" id="q" placeholder="Search movies…"><div class="results" id="res"></div>' : '<p class="muted">The host will choose one.</p>'}</div></div>`;
      if (v.isHost) wireSearch((mv) => act('host', { op: 'chooseWinner', movieId: mv.id }));
      return;
    }
    const locked = Array.from({ length: g.total - g.clues.length }, (_, i) => `<li class="locked">Unlocks at ${fmtTime(g.clueTimes[g.clues.length + i])}</li>`).join('');
    let status;
    if (g.solved) status = `<div class="notice"><strong>You got it! +${g.points} points.</strong> Keep it secret until showtime 🤐</div>`;
    else if (g.triedThisClue) status = `<div class="notice red">${g.lastTry ? `“${esc(g.lastTry.title)}” isn't it.` : ''} Wait for the next clue to guess again.</div>`;
    else status = `<p class="small muted">One guess per clue. The earlier you get it, the more points (${g.total + 1 - g.level} points right now).</p>
      <input type="search" id="q" placeholder="Type your guess…" value="${esc(S.q)}" aria-label="Guess the movie"><div class="results" id="res"></div>`;
    panel.innerHTML = `
      <div class="stack">
        ${host}
        <div class="ticket"><div class="kicker">The bucket has been drawn</div><div class="big">Guess the movie</div><div>Clues unlock until showtime.</div></div>
        <div class="card stack">
          <ol class="clues">${g.clues.map((c) => `<li>${esc(c)}</li>`).join('')}${locked}</ol>
          ${status}
        </div>
        ${leaderboardCard(g.leaderboard)}
      </div>`;
    if (!g.solved && !g.triedThisClue) {
      wireSearch((mv) => act('guess', { movieId: mv.id }).then((ok) => { if (ok) toast(S.v.guess.solved ? '🎉 Correct!' : 'Not that one…', !S.v.guess.solved); }));
    }
  }
  // Type-ahead search against the server (used for guessing and for the host's backup pick).
  function wireSearch(onChoose) {
    const q = $('#q'), res = $('#res');
    let seq = 0;
    const draw = async () => {
      const t = q.value.trim();
      const mine = ++seq;
      if (!t) { res.innerHTML = ''; return; }
      res.innerHTML = '<p class="small muted">Searching…</p>';
      let list = [];
      try { list = remember((await fetchMovies(t)).movies).slice(0, 8); } catch (err) { if (mine === seq) res.innerHTML = `<p class="small muted">${esc(err.message)}</p>`; return; }
      if (mine !== seq || !res.isConnected) return;
      res.innerHTML = list.length ? list.map((m) => `<button data-id="${esc(m.id)}">${esc(m.title)} <span class="muted small">${m.year ? `(${m.year})` : ''}</span></button>`).join('') : '<p class="small muted">No matches.</p>';
      $$('button', res).forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
      $$('button', res).forEach((b) => b.addEventListener('click', () => { S.q = ''; document.activeElement?.blur(); S.pending = false; onChoose(known.get(b.dataset.id)); }));
    };
    q.addEventListener('input', () => { S.q = q.value; debounce(draw); });
    if (q.value.trim()) draw();
  }
  function leaderboardCard(lb) {
    if (!lb?.length) return '';
    return `<div class="card"><h3>Leaderboard</h3><ul class="list">${lb.map((p, i) => `
      <li><span class="votes">${i + 1}</span><div class="grow"><div class="name">${esc(p.name)}</div></div>
      ${p.solved ? '<span class="pill good">Got it</span>' : ''}<span class="pill gold">${p.points} pts</span></li>`).join('')}</ul></div>`;
  }

  // ----- movie: the reveal -----
  function panelReveal() {
    const v = S.v;
    if (!v.winner) { panel.innerHTML = `<div class="card center"><p>No movie was chosen tonight.</p></div>`; return; }
    const why = {
      majority: `${v.winnerVotes} of you picked this one — majority rules!`,
      tie: `It was a tie! ${v.winnerVotes} votes each — this one won the coin flip.`,
      random: `Drawn at random from ${v.totalPicks} secret pick${v.totalPicks === 1 ? '' : 's'}.`,
      host: 'Chosen by the host.',
    }[v.drawMethod] || '';
    panel.innerHTML = `
      <div class="stack">
        <div class="reveal">
          <div class="curtain l"></div><div class="curtain r"></div>
          ${poster(v.winner, { big: true, attrs: 'tabindex="-1"' })}
        </div>
        <div class="card stack center">
          <div class="confetti">🎉🍿🎬🍿🎉</div>
          <h2>${esc(v.winner.title)}</h2>
          <p class="muted">${why}</p>
          <p>${esc(v.winner.blurb)}</p>
          ${v.isHost && v.hostInfo ? `<a class="btn btn-gold btn-block" href="${esc(v.hostInfo.openUrl)}" target="_blank" rel="noopener">▶ Open in ${esc(v.hostInfo.serviceName)}</a>
            ${v.hostInfo.type !== 'included' ? `<p class="small muted">This one is a ${v.hostInfo.type} for ${moneyWords(v.hostInfo)}.</p>` : ''}` : ''}
        </div>
        ${leaderboardCard(v.guess?.leaderboard)}
      </div>`;
  }

  // ----- snacks -----
  function panelSnacks() {
    const v = S.v;
    const open = v.snacks.filter((s) => !s.claimedBy), taken = v.snacks.filter((s) => s.claimedBy);
    panel.innerHTML = `
      <div class="stack">
        <h2>Snack sign-up</h2>
        <p class="muted small">Claim what you'll bring so nobody doubles up.</p>
        <form id="addSnack" class="row"><input class="grow" type="text" name="name" maxlength="50" placeholder="Add a snack idea…"><button class="btn btn-red btn-small" type="submit">Add</button></form>
        <div class="card"><h3>Up for grabs</h3>
          <ul class="list">${open.length ? open.map((s) => `<li><div class="grow"><div class="name">${esc(s.name)}</div></div>
            ${v.isHost ? `<button class="btn btn-ghost btn-small" data-op="remove" data-id="${s.id}" aria-label="Remove">✕</button>` : ''}
            <button class="btn btn-gold btn-small" data-op="claim" data-id="${s.id}">I'll bring it</button></li>`).join('') : '<li class="muted">Everything is claimed! Add more above.</li>'}</ul></div>
        ${taken.length ? `<div class="card"><h3>Who's bringing what</h3><ul class="list">${taken.map((s) => `<li class="claimed"><div class="grow"><div class="name">${esc(s.name)}</div><div class="sub">${s.mine ? 'You' : esc(s.claimedBy)}</div></div>
          ${s.mine ? `<button class="btn btn-ghost btn-small" data-op="unclaim" data-id="${s.id}">Undo</button>` : '<span class="pill good">Covered</span>'}</li>`).join('')}</ul></div>` : ''}
      </div>`;
    $('#addSnack').addEventListener('submit', async (e) => { e.preventDefault(); const i = e.target.name; if (await act('snack', { op: 'add', name: i.value })) i.value = ''; });
    $$('[data-op]', panel).forEach((b) => b.addEventListener('click', async () => {
      const ok = await act('snack', { op: b.dataset.op, id: b.dataset.id });
      if (ok && b.dataset.op === 'claim') setTimeout(() => upNext('snack'), 400);
    }));
  }

  // ----- board games -----
  function panelBoard() {
    const v = S.v;
    panel.innerHTML = `
      <div class="stack">
        <h2>Board game vote</h2>
        <p class="muted small">Suggest a game, or tap “I'm in” on someone else's. Most votes rises to the top.</p>
        <form id="addGame" class="row"><input class="grow" type="text" name="name" maxlength="50" placeholder="e.g. Uno, Clue, Pictionary"><button class="btn btn-red btn-small" type="submit">Suggest</button></form>
        <div class="card"><ul class="list">${v.boardGames.length ? v.boardGames.map((g, i) => `
          <li><span class="votes">${g.votes}</span><div class="grow"><div class="name">${i === 0 ? '👑 ' : ''}${esc(g.name)}</div><div class="sub">${g.voters.map(esc).join(', ')}</div></div>
          ${v.isHost ? `<button class="btn btn-ghost btn-small" data-op="remove" data-id="${g.id}" aria-label="Remove">✕</button>` : ''}
          <button class="btn btn-small ${g.mine ? 'btn-ghost' : 'btn-gold'}" data-op="vote" data-id="${g.id}">${g.mine ? 'Leave' : "I'm in"}</button></li>`).join('') : '<li class="muted">No games suggested yet.</li>'}</ul></div>
      </div>`;
    $('#addGame').addEventListener('submit', async (e) => { e.preventDefault(); const i = e.target.name; if (await act('boardgame', { op: 'add', name: i.value })) { i.value = ''; i.blur(); setTimeout(() => upNext('board'), 400); } });
    $$('[data-op]', panel).forEach((b) => b.addEventListener('click', async () => {
      const ok = await act('boardgame', { op: b.dataset.op, id: b.dataset.id });
      if (ok && b.dataset.op === 'vote' && S.v.boardGames.some((g) => g.mine)) setTimeout(() => upNext('board'), 400);
    }));
  }

  // ----- games -----
  function panelGames() {
    const v = S.v;
    panel.innerHTML = `
      <div class="stack">
        <h2>Party games</h2>
        <div class="card stack">
          <h3>🤳 Forehead Flicks</h3>
          <p class="muted small">Hold the phone on your forehead facing everyone. They act out or describe the movie — you guess! 60 seconds, as many as you can.</p>
          <button class="btn btn-gold btn-block" id="playFF">Play</button>
        </div>
        <div class="card stack">
          <h3>🕵️ Guess Tonight's Movie</h3>
          <p class="muted small">${v.stage === 'planning' ? `Unlocks when doors open at ${fmtTime(v.arriveAt)}. Clues about the winning movie appear one by one — guess early for more points.` : 'It\'s on! Head to the Movie tab.'}</p>
          ${v.stage !== 'planning' ? '<button class="btn btn-red btn-block" id="goGuess">Go guess</button>' : ''}
        </div>
        <div class="card stack"><h3>🛒 More games</h3><p class="muted small">Coming soon: more games to unlock.</p></div>
      </div>`;
    $('#playFF').addEventListener('click', async () => foreheadFlicks(await movies()));
    $('#goGuess')?.addEventListener('click', () => { S.tab = 'movie'; renderTabs(); renderPanel(); });
  }

  // ----- family / invite -----
  function panelFamily() {
    const v = S.v;
    const link = `${location.origin}/#/join/${v.code}`;
    panel.innerHTML = `
      <div class="stack">
        <div class="ticket center">
          <div class="kicker">Invite code</div>
          <div class="big">${esc(v.code)}</div>
          <div class="small" style="word-break:break-all">${esc(link)}</div>
        </div>
        <div class="row"><button class="btn btn-gold grow" id="share">Share invite</button><button class="btn btn-ghost grow" id="copy">Copy link</button></div>
        <button class="btn btn-ghost btn-block" id="howItWorks">🎟️ My ticket &amp; how it works</button>
        <div class="card stack">
          <h3>📺 Show it on the TV</h3>
          <p class="small muted">On your TV's web browser, go to <strong>${esc(location.host)}/tv</strong> and enter code <strong>${esc(v.code)}</strong>. Or open TV mode here and AirPlay / cast this screen to the TV.</p>
          <a class="btn btn-red btn-block" href="#/tv/${esc(v.code)}" target="_blank" rel="noopener">Open TV mode</a>
        </div>
        <div class="card"><h3>Who's coming (${v.members.length})</h3><ul class="list">${v.members.map((m) => `
          <li><div class="grow"><div class="name">${esc(m.name)}${m.isMe ? ' (you)' : ''}</div><div class="sub">${m.isHost ? 'Host' : 'Guest'}</div></div>
          ${v.stage === 'planning' ? (m.picked ? '<span class="pill good">Picked ✓</span>' : '<span class="pill">Not yet</span>') : ''}</li>`).join('')}</ul></div>
        ${v.isHost ? `
          <div class="card stack">
            <h3>Host settings</h3>
            <p class="small muted">Services: ${esc(v.settings.services.join(', ') || 'none')}<br>Paid movies: ${v.settings.allowPaid ? `yes, ${v.settings.priceCap === 'any' ? 'any price' : `up to $${v.settings.priceCap}`}` : 'no'}<br>Highest rating: ${esc(v.settings.maxRating)}</p>
            <p class="small muted">Theme (everyone sees it):</p>
            ${themePicker(v.theme, 'nightTheme')}
            <p class="small muted">The movie is revealed automatically at showtime. Everyone here early? You can start sooner:</p>
            <div class="row">
              <button class="btn btn-ghost btn-small grow" data-host="openDoors" ${v.stage !== 'planning' ? 'disabled' : ''}>Open doors early</button>
              <button class="btn btn-red btn-small grow" data-host="startNow" ${v.stage === 'showtime' ? 'disabled' : ''}>Reveal movie now</button>
            </div>
          </div>` : `<p class="center muted small">Hosted by ${esc(v.hostName)}</p>`}
      </div>`;
    $('#howItWorks').addEventListener('click', () => openGuide());
    $('#copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); toast('Link copied!'); } catch { toast(link); } });
    $('#share').addEventListener('click', async () => {
      const text = `You're invited to ${v.title}! Arrive by ${fmtTime(v.arriveAt)} on ${fmtDay(v.startAt)}. Join on Good Reel Hunting with code ${v.code}:`;
      if (navigator.share) { try { await navigator.share({ title: 'Good Reel Hunting invite', text, url: link }); } catch { /* cancelled */ } }
      else { try { await navigator.clipboard.writeText(`${text} ${link}`); toast('Invite copied — paste it in a text!'); } catch { toast(link); } }
    });
    $$('input[name=nightTheme]', panel).forEach((r) => r.addEventListener('change', () => act('host', { op: 'setTheme', theme: r.value })));
    $$('[data-host]', panel).forEach((b) => b.addEventListener('click', () => {
      const msg = b.dataset.host === 'openDoors' ? 'Open doors early? This locks everyone\'s picks and starts the clues.' : 'Start the 10-second countdown and reveal the movie to everyone?';
      if (confirm(msg)) act('host', { op: b.dataset.host });
    }));
  }


  // ----- your checklist (Movie tab, before doors open) -----
  function checklist() {
    const v = S.v;
    const mySnack = (v.snacks || []).find((x) => x.mine);
    const items = [];
    if (v.isHost) items.push({ done: v.members.length > 1, text: v.members.length > 1 ? `Family invited (${v.members.length - 1} joined)` : 'Invite your family', go: 'family' });
    items.push({ done: !!v.myPick, text: v.myPick ? 'Secret movie picked' : 'Pick your secret movie', go: null });
    if (v.features.snacks) items.push({ done: !!mySnack, text: mySnack ? `Bringing ${mySnack.name}` : 'Bring a snack (optional)', go: 'snacks' });
    items.push({ done: false, text: `Arrive by ${fmtTime(v.arriveAt)} on ${fmtDay(v.arriveAt)}`, go: null });
    return `<div class="card checklist"><h3>Your checklist</h3><ul>${items.map((it) => `
      <li class="${it.done ? 'done' : ''}"><span class="check">${it.done ? '✓' : ''}</span><span class="grow">${esc(it.text)}</span>
      ${it.go && !it.done ? `<button class="btn btn-ghost btn-small" data-go="${it.go}">Go</button>` : ''}</li>`).join('')}</ul></div>`;
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b && b.closest('.checklist')) { S.tab = b.dataset.go; renderTabs(); renderPanel(); window.scrollTo(0, 0); }
  });

  // ----- your ticket + "how tonight works" -----
  function ticketHtml(v) {
    return `<div class="admit">
      <div class="admit-main">
        <div class="admit-top">${v.isHost ? 'Host · All access' : 'Admit one'}</div>
        <div class="admit-title">${esc(v.title)}</div>
        <div class="admit-grid">
          <div><small>${v.isHost ? 'Host' : 'Guest'}</small><b>${esc(v.me.name)}</b></div>
          <div><small>Date</small><b>${fmtDay(v.startAt)}</b></div>
          <div><small>Doors open</small><b>${fmtTime(v.arriveAt)}</b></div>
          <div><small>Showtime</small><b>${fmtTime(v.startAt)}</b></div>
          <div><small>Hosted by</small><b>${esc(v.hostName)}</b></div>
          <div><small>Seat</small><b>Comfy spot</b></div>
        </div>
      </div>
      <div class="admit-stub"><span>No. ${esc(v.code)}</span><i class="barcode"></i></div>
    </div>`;
  }
  function planItems(v) {
    const items = [];
    if (v.isHost) items.push({ icon: '📨', text: 'Invite your family', sub: `Share code ${v.code}` });
    items.push({ icon: '🤫', text: 'Pick your secret movie', sub: 'Nobody sees it. Same picks win!' });
    if (v.features.snacks) items.push({ icon: '🍿', text: 'Bring a snack', sub: 'Optional', optional: true });
    if (v.features.boardGames) items.push({ icon: '🎲', text: 'Vote on a board game', sub: 'Optional', optional: true });
    items.push({ icon: '⏰', text: `Arrive by ${fmtTime(v.arriveAt)}`, sub: `${fmtDay(v.arriveAt)} — picks lock when doors open` });
    items.push({ icon: '🎬', text: `Showtime at ${fmtTime(v.startAt)}`, sub: v.features.games ? 'Guess the movie from clues, then the big reveal' : 'Countdown, then the big reveal' });
    return items;
  }
  function openGuide() {
    const v = S.v; if (!v || $('#guide')) return;
    let i = 0;
    const ov = document.createElement('div');
    ov.className = 'overlay guide'; ov.id = 'guide';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Your ticket and tonight\'s plan');
    document.body.appendChild(ov);
    const close = () => { ov.remove(); local.saveNight(id, { seenGuide: true }); };
    const start = () => {
      close();
      // Hosts start by inviting; everyone else starts by picking a movie.
      S.tab = v.isHost && v.members.length < 2 ? 'family' : 'movie';
      renderTabs(); renderPanel(); window.scrollTo(0, 0);
    };
    const draw = () => {
      const body = i === 0 ? `
          <div class="guide-ticket">${ticketHtml(S.v)}</div>
          <h2 class="center">${v.isHost ? 'You\'re hosting!' : 'You\'re in! 🎉'}</h2>
          <p class="center muted">Here's your ticket to ${esc(v.title)}.</p>` : `
          <h2 class="center">Tonight's plan</h2>
          <ol class="plan">${planItems(S.v).map((it, k) => `
            <li><span class="plan-num">${k + 1}</span><span class="plan-ic">${it.icon}</span>
              <span class="grow"><strong>${esc(it.text)}</strong><small>${esc(it.sub)}</small></span></li>`).join('')}</ol>`;
      ov.innerHTML = `
        <div class="ov-top"><span></span><button class="back" data-x>Skip</button></div>
        <div class="guide-body">${body}</div>
        <div class="guide-dots"><i class="${i === 0 ? 'on' : ''}"></i><i class="${i === 1 ? 'on' : ''}"></i></div>
        <button class="btn btn-gold btn-block" data-next>${i === 0 ? 'See tonight\'s plan →' : 'Let\'s get started →'}</button>`;
      $('[data-x]', ov).addEventListener('click', start);
      $('[data-next]', ov).addEventListener('click', () => { if (i === 0) { i = 1; draw(); } else start(); });
    };
    let x0 = null;
    ov.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    ov.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (dx < -50 && i === 0) { i = 1; draw(); } else if (dx > 50 && i === 1) { i = 0; draw(); }
    });
    draw();
  }

  // ----- "Up next": walk new people through it one step at a time -----
  // After picking a movie -> snack -> board game -> all set. Shown until they finish or skip.
  function upNext(after) {
    const v = S.v;
    if (!v || v.stage !== 'planning' || local.nights()[id]?.flowDone) return;
    const order = ['pick', 'snack', 'board', 'done'];
    let k = order.indexOf(after) + 1;
    const wanted = (step) => (step === 'snack' ? v.features.snacks && !(v.snacks || []).some((x) => x.mine)
      : step === 'board' ? v.features.boardGames && !(v.boardGames || []).some((g) => g.mine) : true);
    while (k < order.length - 1 && !wanted(order[k])) k++;
    const step = order[k];
    $('#upnext')?.remove();
    const el = document.createElement('div');
    el.id = 'upnext'; el.className = 'upnext'; el.setAttribute('role', 'dialog');
    const lead = after === 'pick' ? 'Your movie is in the bucket! 🤫' : after === 'snack' ? 'Snack sorted! 🍿' : after === 'board' ? 'Vote counted! 🎲' : '';
    const card = {
      snack: { ic: '🍿', title: 'Up next: wanna bring a snack?', body: 'Totally optional — claim one so nobody doubles up.', go: 'snacks', btn: 'Pick a snack' },
      board: { ic: '🎲', title: 'Up next: vote on a board game?', body: 'For while everyone arrives. Suggest one or join someone else\'s.', go: 'board', btn: 'Vote' },
      done: { ic: '🎉', title: 'You\'re all set!', body: `See you at ${fmtTime(v.arriveAt)} on ${fmtDay(v.arriveAt)}. Keep an eye on the countdown!`, go: null, btn: 'Got it' },
    }[step];
    el.innerHTML = `<div class="upnext-card">
      ${lead ? `<p class="upnext-lead">${lead}</p>` : ''}
      <div class="upnext-row"><span class="upnext-ic">${card.ic}</span><div><strong>${card.title}</strong><p class="small muted">${card.body}</p></div></div>
      <div class="row">${card.go ? '<button class="btn btn-ghost grow" data-skip>Skip</button>' : ''}<button class="btn btn-gold grow" data-go>${card.btn}</button></div>
    </div>`;
    document.body.appendChild(el);
    const done = () => { el.remove(); if (step === 'done') local.saveNight(id, { flowDone: true }); };
    $('[data-go]', el).addEventListener('click', () => {
      done();
      if (card.go) { S.tab = card.go; renderTabs(); renderPanel(); window.scrollTo(0, 0); }
    });
    $('[data-skip]', el)?.addEventListener('click', () => { el.remove(); upNext(step); });
  }

  load();
  const poll = setInterval(load, 3000);
  const tick = setInterval(renderHero, 1000);
  cleanup = () => { alive = false; clearInterval(poll); clearInterval(tick); $('#upnext')?.remove(); $$('.overlay').forEach((o) => o.remove()); };
}

// ---------- TV mode (big screen, read-only) ----------
function renderTvEntry() {
  app.innerHTML = `
    <div class="stack" style="max-width:520px;margin:0 auto">
      ${logo('TV mode')}
      <form id="tvForm" class="card stack" style="margin-top:22px">
        <label class="field"><span>Invite code</span><input class="code-input" type="text" name="code" maxlength="6" autocomplete="off" required></label>
        <button class="btn btn-gold btn-block" type="submit">Show on this screen 📺</button>
      </form>
    </div>`;
  const f = $('#tvForm'); f.code.focus();
  f.addEventListener('submit', (e) => { e.preventDefault(); location.hash = `#/tv/${f.code.value.trim().toUpperCase()}`; });
}

let qrLib = null;
function loadQr() {
  if (!qrLib) qrLib = new Promise((resolve) => { const sc = document.createElement('script'); sc.src = '/vendor/qrcode.js'; sc.onload = () => resolve(window.qrcode); sc.onerror = () => resolve(null); document.head.appendChild(sc); });
  return qrLib;
}

function renderTv(code) {
  document.body.classList.add('tv-mode');
  let v = null, offset = 0, lastJson = '', alive = true, bumping = false;
  const joinUrl = `${location.origin}/#/join/${code}`;
  app.innerHTML = `
    <div class="tv">
      <header class="marquee tv-hero" id="tvHero"></header>
      <div id="tvBody"><p class="muted center">Warming up the projector…</p></div>
    </div>`;

  async function load() {
    try {
      const nv = await api(`/api/tv/${encodeURIComponent(code)}`);
      offset = nv.now - Date.now();
      const json = JSON.stringify({ ...nv, now: 0 });
      v = nv;
      applyTheme(v.theme);
      if (json !== lastJson) { lastJson = json; await body(); }
      hero();
    } catch (err) { if (alive) $('#tvBody').innerHTML = `<div class="card center stack"><p>${esc(err.message)}</p><a class="btn btn-gold" href="#/tv">Try another code</a></div>`; }
  }

  function hero() {
    if (!v) return;
    const now = Date.now() + offset;
    const st = v.stage === 'showtime' ? 'showtime' : v.stage === 'seating' ? (v.startAt - now <= 10 * 60 * 1000 ? 'previews' : 'seating') : 'planning';
    document.body.dataset.stage = st;
    finalCountdown(v, now);
    const { dd, hh, mm, ss } = countdownParts(st === 'planning' ? v.arriveAt : v.startAt, now);
    const labels = themeOf(v).labels;
    $('#tvHero').innerHTML = `
      <div class="tv-hero-left">
        <div class="stage-label">${labels[st]}</div>
        <h1 class="night-title">${esc(v.title)}</h1>
        <div class="times">${fmtDay(v.startAt)} · Arrive by <strong>${fmtTime(v.arriveAt)}</strong> · Movie at <strong>${fmtTime(v.startAt)}</strong></div>
      </div>
      <div class="tv-hero-right">
        ${st === 'showtime' ? '<div class="count-label">🍿 Lights down — enjoy the show 🍿</div>' : `
          <div class="count-label">${st === 'planning' ? 'Doors open in' : 'Showtime in'}</div>
          <div class="clock">
            ${dd ? `<div class="unit"><b>${dd}</b><small>days</small></div>` : ''}
            <div class="unit"><b>${pad(hh)}</b><small>hrs</small></div>
            <div class="unit"><b>${pad(mm)}</b><small>min</small></div>
            <div class="unit"><b>${pad(ss)}</b><small>sec</small></div>
          </div>`}
      </div>`;
    if (!bumping && ((v.stage === 'planning' && now >= v.arriveAt) || (v.stage === 'seating' && now >= v.startAt))) {
      bumping = true; load().finally(() => { bumping = false; });
    }
  }

  const list = (items, empty) => (items.length ? `<ul class="tv-list">${items.join('')}</ul>` : `<p class="muted">${empty}</p>`);
  const leaderboard = (lb) => list((lb || []).map((p, i) => `<li><span class="votes">${i + 1}</span><span class="grow">${esc(p.name)}</span>${p.solved ? '<span class="pill good">Got it</span>' : ''}<span class="pill gold">${p.points} pts</span></li>`), 'No guesses yet.');

  async function joinPanel() {
    const qr = await loadQr();
    let svg = '';
    if (qr) { const q = qr(0, 'M'); q.addData(joinUrl); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
    return `<section class="tv-panel tv-join">
      <h3>Join on your phone</h3>
      <div class="tv-qr">${svg}</div>
      <p class="muted">or enter code</p>
      <div class="tv-code">${esc(v.code)}</div>
    </section>`;
  }

  async function body() {
    const el = $('#tvBody');
    if (v.stage === 'showtime') {
      const why = { majority: `${v.winnerVotes} of you picked this one — majority rules!`, tie: `A tie at ${v.winnerVotes} votes — this one won the coin flip!`, random: `Drawn at random from ${v.totalPicks} secret pick${v.totalPicks === 1 ? '' : 's'}.`, host: 'Chosen by the host.' }[v.drawMethod] || '';
      el.innerHTML = v.winner ? `
        <div class="tv-reveal">
          <div class="reveal tv-poster"><div class="curtain l"></div><div class="curtain r"></div>${poster(v.winner, { big: true, attrs: 'tabindex="-1"' })}</div>
          <div class="tv-panel stack">
            <div class="confetti">🎉🍿🎬🍿🎉</div>
            <h2 class="tv-winner">${esc(v.winner.title)}</h2>
            <p class="muted">${esc([metaLine(v.winner), v.winner.genre].filter(Boolean).join(' · '))}</p>
            <p class="tv-why">${why}</p>
            <p>${esc(v.winner.blurb)}</p>
            ${v.guess && v.guess.leaderboard.some((p) => p.points) ? `<h3>Guess the Movie — top scores</h3>${leaderboard(v.guess.leaderboard.slice(0, 3))}` : ''}
          </div>
        </div>` : '<div class="tv-panel center"><h2>No movie was picked tonight!</h2></div>';
      return;
    }
    const join = await joinPanel();
    if (v.stage === 'seating') {
      const g = v.guess;
      const clueItems = g.available ? Array.from({ length: g.total }, (_, i) => (i < g.clues.length ? `<li>${esc(g.clues[i])}</li>` : `<li class="locked">Clue ${i + 1} at ${fmtTime(g.clueTimes[i])}</li>`)).join('') : '';
      el.innerHTML = `<div class="tv-grid">
        <section class="tv-panel tv-wide"><h3>🕵️ Guess tonight's movie</h3>${g.available ? `<ol class="clues tv-clues">${clueItems}</ol><p class="muted">Guess on your phone — earlier guesses score more!</p>` : '<p class="muted">The host is choosing tonight\'s movie…</p>'}</section>
        <section class="tv-panel"><h3>🏆 Leaderboard</h3>${leaderboard(g.leaderboard)}</section>
        ${join}
      </div>`;
      return;
    }
    // planning
    const snacks = v.snacks ? `<section class="tv-panel"><h3>🍿 Snacks</h3>${list(v.snacks.map((x) => `<li class="${x.claimedBy ? 'claimed' : ''}"><span class="grow name">${esc(x.name)}</span>${x.claimedBy ? `<span class="pill good">${esc(x.claimedBy)}</span>` : '<span class="pill">Up for grabs</span>'}</li>`), 'No snacks yet.')}</section>` : '';
    const games = v.boardGames && v.boardGames.length ? `<section class="tv-panel"><h3>🎲 Board game vote</h3>${list(v.boardGames.map((g, i) => `<li><span class="votes">${g.votes}</span><span class="grow">${i === 0 ? '👑 ' : ''}${esc(g.name)}</span></li>`), '')}</section>` : '';
    el.innerHTML = `<div class="tv-grid">
      <section class="tv-panel"><h3>👪 Who's coming · ${v.pickCount}/${v.members.length} picked</h3>${list(v.members.map((m) => `<li><span class="grow">${esc(m.name)}${m.isHost ? ' <span class="muted small">(host)</span>' : ''}</span>${m.picked ? '<span class="pill good">Picked ✓</span>' : '<span class="pill">Not yet</span>'}</li>`), '')}</section>
      ${snacks || games}
      ${join}
    </div>`;
  }

  load();
  const poll = setInterval(load, 3000);
  const tick = setInterval(hero, 1000);
  cleanup = () => { alive = false; clearInterval(poll); clearInterval(tick); };
}

// ---------- Forehead Flicks (plays on one phone) ----------
// Tilt the screen toward the floor = got it, toward the ceiling = pass (buttons work too).
// Phones report tilt with different +/- signs, so we learn the sign when you tap Start:
// at that moment you're looking at the screen, so it's facing up toward you.
function foreheadFlicks(movies) {
  const deck = [...movies].sort(() => Math.random() - 0.5);
  let i = 0, score = 0, left = 60, phase = 'intro';
  const results = [];
  const ov = document.createElement('div');
  ov.className = 'overlay ff';
  document.body.appendChild(ov);
  let timer, readyTimer;
  let lastZ = null, faceUpSign = null, armed = false;

  const onMotion = (e) => {
    const g = e.accelerationIncludingGravity; if (!g || g.z == null) return;
    lastZ = g.z;
    if (phase !== 'play' || faceUpSign == null) return;
    const z = g.z * faceUpSign; // now: positive = screen facing up, negative = facing down
    if (!armed) { if (Math.abs(z) < 3.5) armed = true; return; }
    if (z < -7) { armed = false; answer(true); }
    else if (z > 7) { armed = false; answer(false); }
  };
  const stopMotion = () => window.removeEventListener('devicemotion', onMotion);
  const close = () => { clearInterval(timer); clearInterval(readyTimer); stopMotion(); ov.remove(); };

  const flash = (cls) => { ov.classList.add(cls); setTimeout(() => ov.classList.remove(cls), 350); };
  const answer = (ok) => {
    if (phase !== 'play' || i >= deck.length) return;
    if (navigator.vibrate) navigator.vibrate(ok ? 60 : [30, 40, 30]);
    flash(ok ? 'ff-good' : 'ff-pass');
    if (ok) score++;
    results.push({ title: deck[i].title, ok });
    i++;
    show();
  };

  const end = () => {
    phase = 'done'; clearInterval(timer); stopMotion();
    ov.innerHTML = `
      <div class="ov-top"><button class="back" data-x>✕ Close</button><span></span></div>
      <div class="ov-card"><div style="width:100%"><div class="ov-title">${score} point${score === 1 ? '' : 's'}!</div>
        <ul class="list" style="text-align:left;margin-top:16px">${results.map((r) => `<li><div class="grow">${esc(r.title)}</div><span class="pill ${r.ok ? 'good' : ''}">${r.ok ? 'Got it' : 'Passed'}</span></li>`).join('')}</ul></div></div>
      <button class="btn btn-gold btn-block" data-again>Play again</button>`;
    $('[data-x]', ov).addEventListener('click', close);
    $('[data-again]', ov).addEventListener('click', () => { close(); foreheadFlicks(movies); });
  };
  const show = () => {
    if (i >= deck.length) return end();
    ov.innerHTML = `
      <div class="ov-top"><button class="back" data-x>✕ Quit</button><span class="ov-time">${left}</span><span class="pill gold">${score} pts</span></div>
      <div class="ov-card"><div class="ov-title">${esc(deck[i].title)}</div></div>
      <div class="ov-btns"><button class="btn btn-ghost" data-pass>Pass</button><button class="btn btn-good" data-ok>Got it!</button></div>`;
    $('[data-x]', ov).addEventListener('click', close);
    $('[data-ok]', ov).addEventListener('click', () => answer(true));
    $('[data-pass]', ov).addEventListener('click', () => answer(false));
  };

  const begin = () => {
    phase = 'play'; armed = false;
    show();
    timer = setInterval(() => {
      left--;
      const t = $('.ov-time', ov); if (t) t.textContent = left;
      if (left <= 0) end();
    }, 1000);
  };

  ov.innerHTML = `
    <div class="ov-top"><button class="back" data-x>✕ Close</button><span></span></div>
    <div class="ov-card"><div class="stack"><div class="ov-title">Forehead Flicks</div>
      <p>Turn your phone sideways and put it on your forehead, screen facing out.<br>Everyone else acts out the movie. No saying the title!</p>
      <p class="muted">Tilt down = got it 👇 &nbsp; Tilt up = pass 👆</p>
      <p class="ff-rotate">📱↻ Turn your phone sideways</p></div></div>
    <button class="btn btn-gold btn-block" data-start>Start — 60 seconds</button>`;
  $('[data-x]', ov).addEventListener('click', close);
  $('[data-start]', ov).addEventListener('click', async () => {
    // iPhone asks permission for motion; it must be asked right when you tap.
    // We listen either way — phones that don't need permission just start sending.
    window.addEventListener('devicemotion', onMotion);
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        await DeviceMotionEvent.requestPermission();
      }
    } catch { /* buttons still work */ }

    // Get-ready countdown: time to put the phone on your forehead.
    let n = 3;
    const draw = () => {
      ov.innerHTML = `
        <div class="ov-top"><button class="back" data-x>✕ Close</button><span></span></div>
        <div class="ov-card"><div class="stack"><div class="ov-title">${n}</div><p>Phone on your forehead!</p></div></div>`;
      $('[data-x]', ov).addEventListener('click', close);
    };
    draw();
    // Learn which way is "face up" from the first reading (you're looking at the screen).
    setTimeout(() => {
      if (lastZ != null && Math.abs(lastZ) > 2) faceUpSign = lastZ > 0 ? 1 : -1;
      else faceUpSign = /iPhone|iPad|iPod/.test(navigator.userAgent) ? -1 : 1;
    }, 250);
    readyTimer = setInterval(() => {
      n--;
      if (n <= 0) { clearInterval(readyTimer); begin(); } else draw();
    }, 1000);
  });
}

route();
