import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, Share, Alert, Platform, Animated, Linking, TextInput, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import Screen from '../Screen';
import { Marquee, Button, Card, Ticket, Notice, Field, H2, H3, P, B, Pill, Poster, Toggle, toast, buzz } from '../components';
import { api, local, API_URL } from '../api';
import { WelcomeGuide, Checklist, UpNextSheet, nextStep } from './Guide';
import { askPermission, scheduleReminders, remindersOn, setRemindersOn, cancelReminders } from '../notifications';
import { fmtDay, fmtTime, pad, metaLine, money, moneyWords } from '../format';
import { t, fonts, copy, THEME_LIST } from '../theme';

const TABS = [
  { id: 'movie', ic: '🎬', label: 'Movie' },
  { id: 'snacks', ic: '🍿', label: 'Snacks', feature: 'snacks' },
  { id: 'board', ic: '🎲', label: 'Board', feature: 'boardGames' },
  { id: 'games', ic: '🎉', label: 'Games', feature: 'games' },
  { id: 'family', ic: '👪', label: 'Family' },
];

function confirmAsk(title, msg, onYes) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${msg}`)) onYes(); return; }
  Alert.alert(title, msg, [{ text: 'Cancel', style: 'cancel' }, { text: 'Yes', onPress: onYes }]);
}

function displayStage(v, now) {
  if (v.stage === 'showtime') return 'showtime';
  if (v.stage === 'seating') return v.startAt - now <= 10 * 60 * 1000 ? 'previews' : 'seating';
  return 'planning';
}

export default function NightScreen({ nav, params }) {
  const { id } = params;
  const insets = useSafeAreaInsets();
  const [token, setToken] = useState(null);
  const [missing, setMissing] = useState(false);
  const [v, setV] = useState(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [tab, setTab] = useState(params.justCreated ? 'family' : 'movie');
  const [movies, setMovies] = useState(null);
  const scrollRef = useRef(null);
  const reminderKey = useRef('');
  const [guide, setGuide] = useState(false);
  const [upNext, setUpNext] = useState(null); // { step, after }
  const guideChecked = useRef(false);
  const asked = useRef(false);
  const lastStage = useRef(null);
  const bumping = useRef(false);

  useEffect(() => { local.nights().then((all) => { if (all[id]?.token) setToken(all[id].token); else setMissing(true); }); }, [id]);

  const apply = useCallback((nv) => {
    setOffset(nv.now - Date.now());
    if (lastStage.current && lastStage.current !== nv.stage) {
      setTab('movie');
      if (nv.stage === 'showtime') buzz.success(); else buzz.medium();
    }
    lastStage.current = nv.stage;
    nav.setTheme?.(nv.theme);
    setV(nv);
    if (!guideChecked.current) {
      guideChecked.current = true;
      if (nv.stage !== 'showtime') local.nights().then((all) => { if (!all[id]?.seenGuide) setGuide(true); });
    }
    // (Re)schedule reminders when anything they mention changes.
    const key = JSON.stringify([nv.arriveAt, nv.startAt, nv.title, nv.stage, nv.myPick?.id, (nv.snacks || []).filter((x) => x.mine).map((x) => x.name)]);
    if (key !== reminderKey.current) {
      reminderKey.current = key;
      (async () => {
        if (!asked.current && nv.stage !== 'showtime') { asked.current = true; await askPermission(); }
        await scheduleReminders(nv);
      })();
    }
    local.saveNight(id, { title: nv.title, startAt: nv.startAt, isHost: nv.isHost });
  }, [id]);

  const load = useCallback(async () => {
    if (!token) return;
    try { apply(await api(`/api/nights/${id}?token=${encodeURIComponent(token)}`)); }
    catch (e) { toast(e.message, true); }
  }, [id, token, apply]);

  const act = useCallback(async (path, body) => {
    try { const nv = await api(`/api/nights/${id}/${path}`, { token, ...body }); apply(nv); return nv; }
    catch (e) { toast(e.message, true); return null; }
  }, [id, token, apply]);

  // Movies come from the server (real movie database or sample list), a page at a time.
  const fetchMovies = useCallback((q = '', page = 1) =>
    api(`/api/nights/${id}/movies?token=${encodeURIComponent(token)}&q=${encodeURIComponent(q)}&page=${page}`), [id, token]);
  const getMovies = useCallback(async () => {
    if (movies) return movies;
    try { const r = await fetchMovies(); setMovies(r.movies); return r.movies; }
    catch (e) { toast(e.message, true); return []; }
  }, [movies, fetchMovies]);

  useEffect(() => {
    if (!token) return undefined;
    load();
    const poll = setInterval(load, 3000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [token, load]);

  useEffect(() => { if (token && tab === 'games') getMovies(); }, [token, tab, getMovies]);

  // When the clock passes a milestone, ask the server to move things along.
  const serverNow = now + offset;
  useEffect(() => {
    if (!v || bumping.current) return;
    if ((v.stage === 'planning' && serverNow >= v.arriveAt) || (v.stage === 'seating' && serverNow >= v.startAt)) {
      bumping.current = true; load().finally(() => { bumping.current = false; });
    }
  }, [serverNow, v, load]);

  if (missing) {
    return (
      <Screen onBack={nav.home}>
        <Card><P center>This phone hasn't joined that movie night yet.</P><Button title="Enter an invite code" onPress={() => nav.replace('join')} /></Card>
      </Screen>
    );
  }
  if (!v) {
    return <Screen onBack={nav.home}><P muted center style={{ marginTop: 60 }}>Warming up the projector…</P></Screen>;
  }

  const tabs = TABS.filter((x) => !x.feature || v.features[x.feature]);
  const st = displayStage(v, serverNow);
  const ctx = { v, act, movies, getMovies, fetchMovies, rescheduleReminders: () => { reminderKey.current = ''; load(); }, nav, setTab, serverNow, openForehead: (list) => nav.push('forehead', { movies: list }), openGuide: () => setGuide(true),
    goTab: (x) => { setTab(x); scrollRef.current?.scrollTo({ y: 0, animated: false }); },
    // Walk new people through: movie -> snack -> board game -> all set (until they finish once).
    afterStep: async (after, nv) => {
      const all = await local.nights();
      if (all[id]?.flowDone || !nv || nv.stage !== 'planning') { if (after === 'pick') toast('Your secret pick is in! 🤫'); return; }
      setUpNext({ step: nextStep(after, nv), after });
    } };
  const Panel = { movie: v.stage === 'planning' ? PickPanel : v.stage === 'seating' ? GuessPanel : RevealPanel, snacks: SnacksPanel, board: BoardPanel, games: GamesPanel, family: FamilyPanel }[tab] || PickPanel;

  return (
    <View style={{ flex: 1 }}>
      <Screen onBack={nav.home} bottomPad={110} scrollRef={scrollRef}>
        <Hero v={v} st={st} now={serverNow} />
        <Panel {...ctx} />
      </Screen>
      <FinalCountdown v={v} now={serverNow} />
      <WelcomeGuide visible={guide} v={v} onClose={() => { setGuide(false); local.saveNight(id, { seenGuide: true }); }}
        onStart={() => ctx.goTab(v.isHost && v.members.length < 2 ? 'family' : 'movie')} />
      {upNext ? <UpNextSheet step={upNext.step} after={upNext.after} v={v}
        onGo={(x) => { setUpNext(null); ctx.goTab(x); }}
        onSkip={(step) => setUpNext({ step: nextStep(step, v), after: null })}
        onDone={() => { setUpNext(null); local.saveNight(id, { flowDone: true }); }} /> : null}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: t.tabBar, borderTopWidth: 1, borderColor: t.line, paddingTop: 6, paddingBottom: insets.bottom + 6, paddingHorizontal: 6 }}>
        {tabs.map((x) => {
          const on = x.id === tab;
          return (
            <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: on }}
              onPress={() => { buzz.tap(); setTab(x.id); scrollRef.current?.scrollTo({ y: 0, animated: false }); }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 10, backgroundColor: on ? t.tabOn : 'transparent' }}>
              <Text style={{ fontSize: 20, opacity: on ? 1 : 0.55 }}>{x.ic}</Text>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 0.5, color: on ? t.goldSoft : t.muted, textAlign: 'center' }} numberOfLines={1}>{x.label.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ---------- The 10-second countdown before the reveal (film-leader style) ----------
function FinalCountdown({ v, now }) {
  const left = v.startAt - now;
  const n = v.stage === 'seating' && left > 0 && left <= 10000 ? Math.ceil(left / 1000) : null;
  const [pulse] = useState(() => new Animated.Value(0));
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    if (!n) return;
    if (n <= 3) buzz.medium(); else buzz.tap();
    pulse.setValue(0);
    Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [n, pulse]);
  if (!n) return null;
  const size = Math.min(width * 0.8, height * 0.55, 480);
  return (
    <View accessibilityRole="timer" accessibilityLabel={`${n}`} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: t.leaderBg, alignItems: 'center', justifyContent: 'center', gap: 26 }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 10, borderColor: t.ink, backgroundColor: t.leaderRing, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', width: 4, height: '100%', backgroundColor: t.ink, opacity: 0.6 }} />
        <View style={{ position: 'absolute', height: 4, width: '100%', backgroundColor: t.ink, opacity: 0.6 }} />
        <View style={{ position: 'absolute', width: size * 0.72, height: size * 0.72, borderRadius: size, borderWidth: 4, borderColor: t.ink, opacity: 0.6 }} />
        <Animated.Text style={{ fontFamily: fonts.num, fontSize: size * 0.62, lineHeight: size * 0.7, color: '#fff', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 24, textShadowOffset: { width: 0, height: 0 },
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1.25, 1, 0.96] }) }] }}>{n}</Animated.Text>
      </View>
      <Text style={{ fontFamily: fonts.display, fontSize: 30, color: t.statusBar === 'dark' ? t.redDeep : t.bulb, textShadowColor: t.glow, textShadowRadius: 16, textShadowOffset: { width: 0, height: 0 } }}>{copy.reveal}</Text>
    </View>
  );
}

// ---------- Theme picker (host) ----------
export function ThemePicker({ value, onChange }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {THEME_LIST.map((th) => {
        const on = th.id === value;
        return (
          <Pressable key={th.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { buzz.tap(); onChange(th.id); }}
            style={{ width: '47%', flexGrow: 1, padding: 12, borderRadius: 12, borderWidth: on ? 2.5 : 1.5, borderColor: on ? t.gold : t.line, backgroundColor: t.bg2, gap: 3 }}>
            <View style={{ flexDirection: 'row', gap: 4, marginBottom: 4 }}>
              {th.swatch.map((c) => <View key={c} style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: c, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }} />)}
            </View>
            <Text style={{ fontFamily: fonts.bodyBold, color: t.ink, fontSize: 15 }}>{th.name}</Text>
            <Text style={{ fontFamily: fonts.body, color: t.muted, fontSize: 12 }}>{th.desc}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Countdown hero ----------
function Hero({ v, st, now }) {
  const accent = t.stage[st];
  const target = st === 'planning' ? v.arriveAt : v.startAt;
  let diff = Math.max(0, target - now);
  const dd = Math.floor(diff / 864e5); diff -= dd * 864e5;
  const hh = Math.floor(diff / 36e5); diff -= hh * 36e5;
  const mm = Math.floor(diff / 6e4); diff -= mm * 6e4;
  const ss = Math.floor(diff / 1e3);
  const labels = copy.labels;
  const countLabel = { planning: 'DOORS OPEN IN', seating: 'SHOWTIME IN', previews: 'FIND YOUR SEAT! SHOWTIME IN' }[st];
  const idx = ['planning', 'seating', 'previews', 'showtime'].indexOf(st);
  const unit = (n, l) => (
    <View key={l} style={{ backgroundColor: t.clockBg, borderRadius: 8, paddingTop: 6, paddingBottom: 4, minWidth: 62, alignItems: 'center' }}>
      <Text style={{ fontFamily: fonts.num, fontSize: 50, lineHeight: 52, color: accent, textShadowColor: accent, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } }}>{n}</Text>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 1.5, color: t.muted }}>{l}</Text>
    </View>
  );
  return (
    <Marquee fast={st === 'previews'}>
      <View style={{ backgroundColor: st === 'previews' && Math.floor(now / 1000) % 2 ? accent : t.labelBg, borderRadius: 3, paddingHorizontal: 14, paddingTop: 3 }}>
        <Text style={{ fontFamily: fonts.num, fontSize: 18, letterSpacing: 6, color: t.labelFg }}>{labels[st]}</Text>
      </View>
      <Text style={{ fontFamily: fonts.display, fontSize: 28, color: t.bulb, textAlign: 'center', marginTop: 12, textShadowColor: t.glow, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } }}>{v.title}</Text>
      {st === 'showtime' ? (
        <Text style={{ fontFamily: fonts.bodySemi, color: (t.heroText || t.goldSoft), letterSpacing: 2, fontSize: 13, marginTop: 14, textAlign: 'center' }}>🍿 LIGHTS DOWN — ENJOY THE SHOW 🍿</Text>
      ) : (
        <>
          <Text style={{ fontFamily: fonts.bodySemi, color: (t.heroText || t.goldSoft), letterSpacing: 2.5, fontSize: 12, marginTop: 14 }}>{countLabel}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {dd ? unit(dd, 'DAYS') : null}
            {unit(pad(hh), 'HRS')}{unit(pad(mm), 'MIN')}{unit(pad(ss), 'SEC')}
          </View>
        </>
      )}
      <Text style={{ fontFamily: fonts.body, color: t.ink, fontSize: 14, marginTop: 14, textAlign: 'center' }}>
        {fmtDay(v.startAt)} · Arrive by <Text style={{ color: (t.heroText || t.goldSoft), fontFamily: fonts.bodyBold }}>{fmtTime(v.arriveAt)}</Text> · Movie at <Text style={{ color: (t.heroText || t.goldSoft), fontFamily: fonts.bodyBold }}>{fmtTime(v.startAt)}</Text>
      </Text>
      <View style={{ flexDirection: 'row', marginTop: 16, alignSelf: 'stretch' }}>
        {['Planning', 'Doors open', 'Previews', 'Showtime'].map((l, i) => (
          <View key={l} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <View style={[{ width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: t.dotEdge }, i <= idx ? { backgroundColor: t.bulb, shadowColor: t.bulbGlow, shadowOpacity: 1, shadowRadius: 6 } : { backgroundColor: t.bulbOff }]} />
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 9, letterSpacing: 0.8, color: i <= idx ? t.ink : t.muted }}>{l.toUpperCase()}</Text>
          </View>
        ))}
      </View>
    </Marquee>
  );
}

// ---------- Movie: secret pick ----------
// Search the server as you type (waits a moment after the last keystroke).
function useMovieSearch(fetchMovies, q) {
  const [state, setState] = useState({ list: null, page: 1, more: false, loading: true });
  const seq = useRef(0);
  const load = useCallback(async (reset) => {
    const mine = ++seq.current;
    setState((st) => ({ ...st, loading: true, ...(reset ? { list: null } : {}) }));
    const page = reset ? 1 : state.page + 1;
    try {
      const r = await fetchMovies(q.trim(), page);
      if (mine !== seq.current) return;
      setState((st) => ({ list: [...(reset ? [] : st.list || []), ...r.movies], page, more: r.more, loading: false }));
    } catch (e) {
      if (mine !== seq.current) return;
      toast(e.message, true); setState((st) => ({ ...st, list: st.list || [], loading: false }));
    }
  }, [fetchMovies, q, state.page]);
  useEffect(() => {
    const id = setTimeout(() => load(true), q ? 350 : 0);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, loadMore: () => load(false) };
}

const Credit = ({ v }) => (v.catalog === 'tmdb'
  ? <P small muted center style={{ fontSize: 11, lineHeight: 15 }}>Movie data & posters from TMDB · streaming info from JustWatch.{'\n'}This product uses the TMDB API but is not endorsed or certified by TMDB.</P>
  : null);

function PickPanel({ v, act, fetchMovies, goTab, afterStep }) {
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState(null);
  const { width } = useWindowDimensions();
  const cols = Math.min(width, 600) < 380 ? 2 : 3;
  const tile = (Math.min(width, 600) - 32 - (cols - 1) * 10) / cols;
  const browse = useMovieSearch(fetchMovies, q);
  const list = browse.list || [];
  return (
    <View style={{ gap: 16 }}>
      <Ticket kicker="THE SECRET BUCKET" big={`${v.pickCount} / ${v.members.length}`}>{v.pickCount === v.members.length ? 'Everyone has picked!' : 'people have dropped in a pick'}</Ticket>
      <Checklist v={v} onGoTab={goTab} />
      {v.myPick ? (
        <Card>
          <H3>YOUR SECRET PICK</H3>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ width: 104 }}><Poster movie={v.myPick} selected /></View>
            <View style={{ flex: 1, gap: 8 }}>
              <P small muted>Only you can see this. You can change it until doors open at {fmtTime(v.arriveAt)}.</P>
              <P small muted>If someone else picks the same movie, it jumps to the top!</P>
            </View>
          </View>
        </Card>
      ) : <Notice><P>Pick the movie <B>you</B> want to watch. Nobody else will see your choice — at showtime the bucket is drawn.</P></Notice>}
      <Field value={q} onChangeText={setQ} placeholder="Search any movie…" returnKeyType="search" autoCorrect={false} />
      {!browse.list ? <P muted>Loading movies…</P> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {list.map((m) => (
            <Poster key={m.id} movie={m} style={{ width: tile }} selected={v.myPick?.id === m.id}
              badge={v.isHost && m.access && m.access.type !== 'included' ? money(m.access) : ''}
              onPress={() => { buzz.tap(); setSheet(m); }} />
          ))}
          {!list.length ? <P muted>{q.trim() ? 'No movies you can watch match that search.' : 'No movies found for your services.'}</P> : null}
        </View>
      )}
      {browse.list && browse.more ? <Button title={browse.loading ? 'Loading…' : 'Show more movies'} kind="ghost" disabled={browse.loading} onPress={browse.loadMore} /> : null}
      <Credit v={v} />
      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        {sheet ? <PickSheet movie={sheet} v={v} onClose={() => setSheet(null)} onPick={async () => {
          const nv = await act('pick', { movieId: sheet.id });
          if (nv) { buzz.success(); setSheet(null); setTimeout(() => afterStep('pick', nv), 400); }
        }} /> : null}
      </Modal>
    </View>
  );
}

function PickSheet({ movie, v, onClose, onPick }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ backgroundColor: t.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: t.line, padding: 16, paddingBottom: insets.bottom + 16, gap: 14, maxWidth: 600, width: '100%', alignSelf: 'center' }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.line }} />
        <Poster movie={movie} big />
        <View>
          <H2>{movie.title}</H2>
          <P small muted>{[metaLine(movie), movie.genre].filter(Boolean).join(' · ')}</P>
        </View>
        <P>{movie.blurb}</P>
        {v.isHost && movie.access ? <P small muted>Host-only: {movie.access.type === 'included' ? `included with ${movie.access.serviceName || 'your services'}` : `${movie.access.type} for ${moneyWords(movie.access)}${movie.access.serviceName ? ` on ${movie.access.serviceName}` : ''}`}</P> : null}
        <Button title="Drop it in the bucket" icon="🎟️" onPress={onPick} />
        <Button title="Close" kind="ghost" onPress={onClose} />
      </View>
    </View>
  );
}

// ---------- Search list used for guessing ----------
function MovieSearch({ fetchMovies, onChoose, placeholder }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!q.trim()) { setList([]); return undefined; }
    let live = true;
    setBusy(true);
    const id = setTimeout(async () => {
      try { const r = await fetchMovies(q.trim()); if (live) setList(r.movies.slice(0, 8)); }
      catch (e) { if (live) toast(e.message, true); }
      finally { if (live) setBusy(false); }
    }, 350);
    return () => { live = false; clearTimeout(id); };
  }, [q, fetchMovies]);
  return (
    <View style={{ gap: 6 }}>
      <Field value={q} onChangeText={setQ} placeholder={placeholder} autoCorrect={false} />
      {busy && q.trim() ? <P small muted>Searching…</P> : null}
      {list.map((m) => (
        <Pressable key={m.id} onPress={() => { setQ(''); onChoose(m); }} style={{ backgroundColor: t.bg2, borderWidth: 1, borderColor: t.line, borderRadius: 10, padding: 13 }}>
          <Text style={{ fontFamily: fonts.bodyMed, color: t.ink, fontSize: 15 }}>{m.title} <Text style={{ color: t.muted, fontSize: 13 }}>{m.year ? `(${m.year})` : ''}</Text></Text>
        </Pressable>
      ))}
    </View>
  );
}

function Leaderboard({ lb }) {
  if (!lb?.length) return null;
  return (
    <Card style={{ gap: 0 }}>
      <H3 style={{ marginBottom: 4 }}>LEADERBOARD</H3>
      {lb.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: t.line, borderStyle: 'dashed' }}>
          <Text style={{ fontFamily: fonts.num, fontSize: 26, color: t.gold, width: 28, textAlign: 'center' }}>{i + 1}</Text>
          <Text style={{ flex: 1, fontFamily: fonts.bodySemi, color: t.ink, fontSize: 16 }}>{p.name}</Text>
          {p.solved ? <Pill tone="good">Got it</Pill> : null}
          <Pill tone="gold">{p.points} pts</Pill>
        </View>
      ))}
    </Card>
  );
}

// ---------- Movie: guess the movie (doors open) ----------
function GuessPanel({ v, act, fetchMovies }) {
  const g = v.guess;
  const host = v.isHost && v.hostInfo ? (
    <Notice><P><B>Host heads-up:</B> tonight's movie is on <B>{v.hostInfo.serviceName}</B>{v.hostInfo.type !== 'included' ? <> — it's a <B>{v.hostInfo.type} for {moneyWords(v.hostInfo)}</B></> : null}. Get that app open on the TV! (We won't tell you which movie.)</P></Notice>
  ) : null;
  if (!g.available) {
    return (
      <View style={{ gap: 16 }}>
        {host}
        <Card>
          <H3>NOBODY PICKED A MOVIE!</H3>
          {v.isHost ? <><P muted>As the host, choose one for tonight:</P> <MovieSearch fetchMovies={fetchMovies} placeholder="Search movies…" onChoose={(m) => act('host', { op: 'chooseWinner', movieId: m.id })} /></> : <P muted>The host will choose one.</P>}
        </Card>
      </View>
    );
  }
  return (
    <View style={{ gap: 16 }}>
      {host}
      <Ticket kicker="THE BUCKET HAS BEEN DRAWN" big="GUESS THE MOVIE">Clues unlock until showtime.</Ticket>
      <Card>
        {Array.from({ length: g.total }, (_, i) => {
          const open = i < g.clues.length;
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 10, backgroundColor: t.bg2, borderRadius: 10, padding: 11, alignItems: 'flex-start' }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: open ? t.gold : t.bulbOff, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: fonts.num, fontSize: 17, color: open ? t.onGold : t.muted, lineHeight: 22 }}>{i + 1}</Text>
              </View>
              <Text style={{ flex: 1, fontFamily: fonts.body, fontStyle: open ? 'normal' : 'italic', color: open ? t.ink : t.muted, fontSize: 15, lineHeight: 21 }}>
                {open ? g.clues[i] : `Unlocks at ${fmtTime(g.clueTimes[i])}`}
              </Text>
            </View>
          );
        })}
        {g.solved ? <Notice><P><B>You got it! +{g.points} points.</B> Keep it secret until showtime 🤐</P></Notice>
          : g.triedThisClue ? <Notice tone="red"><P>{g.lastTry ? `“${g.lastTry.title}” isn't it. ` : ''}Wait for the next clue to guess again.</P></Notice>
            : <>
              <P small muted>One guess per clue. The earlier you get it, the more points ({g.total + 1 - g.level} points right now).</P>
              <MovieSearch fetchMovies={fetchMovies} placeholder="Type your guess…" onChoose={async (m) => {
                const nv = await act('guess', { movieId: m.id });
                if (nv?.guess?.solved) { buzz.success(); toast('🎉 Correct!'); } else if (nv) toast('Not that one…', true);
              }} />
            </>}
      </Card>
      <Leaderboard lb={g.leaderboard} />
    </View>
  );
}

// ---------- Movie: the reveal ----------
function RevealPanel({ v }) {
  const [curtain] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  useEffect(() => {
    Animated.timing(curtain, { toValue: 1, duration: 1800, delay: 400, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [curtain]);
  if (!v.winner) return <Card><P center>No movie was chosen tonight.</P></Card>;
  const why = {
    majority: `${v.winnerVotes} of you picked this one — majority rules!`,
    tie: `It was a tie! ${v.winnerVotes} votes each — this one won the coin flip.`,
    random: `Drawn at random from ${v.totalPicks} secret pick${v.totalPicks === 1 ? '' : 's'}.`,
    host: 'Chosen by the host.',
  }[v.drawMethod] || '';
  const half = w / 2 + 2;
  const stripes = (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {Array.from({ length: 14 }, (_, i) => <View key={i} style={{ flex: 1, backgroundColor: t.curtain[i % 3] }} />)}
    </View>
  );
  return (
    <View style={{ gap: 16 }}>
      <View style={{ borderRadius: 14, overflow: 'hidden' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Poster movie={v.winner} big />
        {w ? <>
          <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: half, transform: [{ translateX: curtain.interpolate({ inputRange: [0, 1], outputRange: [0, -half] }) }] }}>{stripes}</Animated.View>
          <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: half, transform: [{ translateX: curtain.interpolate({ inputRange: [0, 1], outputRange: [0, half] }) }] }}>{stripes}</Animated.View>
        </> : null}
      </View>
      <Card style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 22, letterSpacing: 6 }}>🎉🍿🎬🍿🎉</Text>
        <H2 style={{ textAlign: 'center' }}>{v.winner.title}</H2>
        <P muted center>{why}</P>
        <P center>{v.winner.blurb}</P>
        {v.isHost && v.hostInfo ? <>
          <Button style={{ alignSelf: 'stretch' }} title={`Open in ${v.hostInfo.serviceName}`} icon="▶" onPress={() => Linking.openURL(v.hostInfo.openUrl)} />
          {v.hostInfo.type !== 'included' ? <P small muted>This one is a {v.hostInfo.type} for {moneyWords(v.hostInfo)}.</P> : null}
        </> : null}
      </Card>
      <Leaderboard lb={v.guess?.leaderboard} />
    </View>
  );
}

// ---------- Snacks ----------
function Row({ children, first }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderColor: t.line, borderStyle: 'dashed' }}>{children}</View>;
}
function AddRow({ placeholder, button, onAdd }) {
  const [val, setVal] = useState('');
  const submit = async () => { if (val.trim() && await onAdd(val)) setVal(''); };
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <TextInput value={val} onChangeText={setVal} onSubmitEditing={submit} returnKeyType="done" maxLength={50} placeholder={placeholder} placeholderTextColor="#8a7760"
        style={{ flex: 1, backgroundColor: t.bg2, borderWidth: 1.5, borderColor: t.line, color: t.ink, borderRadius: 10, paddingHorizontal: 14, minHeight: 48, fontFamily: fonts.bodyMed, fontSize: 16 }} />
      <Button title={button} kind="red" small onPress={submit} />
    </View>
  );
}

function SnacksPanel({ v, act, afterStep }) {
  const open = v.snacks.filter((x) => !x.claimedBy), taken = v.snacks.filter((x) => x.claimedBy);
  return (
    <View style={{ gap: 16 }}>
      <H2>Snack sign-up</H2>
      <P small muted>Claim what you'll bring so nobody doubles up.</P>
      <AddRow placeholder="Add a snack idea…" button="Add" onAdd={(name) => act('snack', { op: 'add', name })} />
      <Card style={{ gap: 0 }}>
        <H3 style={{ marginBottom: 4 }}>UP FOR GRABS</H3>
        {open.length ? open.map((x, i) => (
          <Row key={x.id} first={!i}>
            <Text style={{ flex: 1, fontFamily: fonts.bodySemi, color: t.ink, fontSize: 16 }}>{x.name}</Text>
            {v.isHost ? <Button title="✕" kind="ghost" small onPress={() => act('snack', { op: 'remove', id: x.id })} /> : null}
            <Button title="I'll bring it" small onPress={async () => { const nv = await act('snack', { op: 'claim', id: x.id }); if (nv) { buzz.success(); afterStep('snack', nv); } }} />
          </Row>
        )) : <P muted>Everything is claimed! Add more above.</P>}
      </Card>
      {taken.length ? (
        <Card style={{ gap: 0 }}>
          <H3 style={{ marginBottom: 4 }}>WHO'S BRINGING WHAT</H3>
          {taken.map((x, i) => (
            <Row key={x.id} first={!i}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodySemi, color: t.muted, fontSize: 16, textDecorationLine: 'line-through', textDecorationColor: t.red }}>{x.name}</Text>
                <Text style={{ fontFamily: fonts.body, color: t.muted, fontSize: 13 }}>{x.mine ? 'You' : x.claimedBy}</Text>
              </View>
              {x.mine ? <Button title="Undo" kind="ghost" small onPress={() => act('snack', { op: 'unclaim', id: x.id })} /> : <Pill tone="good">Covered</Pill>}
            </Row>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

// ---------- Board games ----------
function BoardPanel({ v, act, afterStep }) {
  return (
    <View style={{ gap: 16 }}>
      <H2>Board game vote</H2>
      <P small muted>Suggest a game, or tap “I'm in” on someone else's. Most votes rises to the top.</P>
      <AddRow placeholder="e.g. Uno, Clue, Pictionary" button="Suggest" onAdd={async (name) => { const nv = await act('boardgame', { op: 'add', name }); if (nv) afterStep('board', nv); return nv; }} />
      <Card style={{ gap: 0 }}>
        {v.boardGames.length ? v.boardGames.map((g, i) => (
          <Row key={g.id} first={!i}>
            <Text style={{ fontFamily: fonts.num, fontSize: 30, color: t.gold, width: 30, textAlign: 'center' }}>{g.votes}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodySemi, color: t.ink, fontSize: 16 }}>{i === 0 ? '👑 ' : ''}{g.name}</Text>
              <Text style={{ fontFamily: fonts.body, color: t.muted, fontSize: 13 }}>{g.voters.join(', ')}</Text>
            </View>
            {v.isHost ? <Button title="✕" kind="ghost" small onPress={() => act('boardgame', { op: 'remove', id: g.id })} /> : null}
            <Button title={g.mine ? 'Leave' : "I'm in"} kind={g.mine ? 'ghost' : 'gold'} small onPress={async () => { const nv = await act('boardgame', { op: 'vote', id: g.id }); if (nv && nv.boardGames.some((x) => x.mine)) afterStep('board', nv); }} />
          </Row>
        )) : <P muted>No games suggested yet.</P>}
      </Card>
    </View>
  );
}

// ---------- Games ----------
function GamesPanel({ v, setTab, openForehead, getMovies }) {
  return (
    <View style={{ gap: 16 }}>
      <H2>Party games</H2>
      <Card>
        <H3>🤳 FOREHEAD FLICKS</H3>
        <P small muted>Hold the phone on your forehead facing everyone. They act out the movie — you guess! Tilt down when you get it, tilt up to pass. 60 seconds.</P>
        <Button title="Play" onPress={async () => openForehead(await getMovies())} />
      </Card>
      <Card>
        <H3>🕵️ GUESS TONIGHT'S MOVIE</H3>
        <P small muted>{v.stage === 'planning' ? `Unlocks when doors open at ${fmtTime(v.arriveAt)}. Clues about the winning movie appear one by one — guess early for more points.` : "It's on! Head to the Movie tab."}</P>
        {v.stage !== 'planning' ? <Button title="Go guess" kind="red" onPress={() => setTab('movie')} /> : null}
      </Card>
      <Card><H3>🛒 MORE GAMES</H3><P small muted>Coming soon: more games to unlock.</P></Card>
    </View>
  );
}

// ---------- Family / invite ----------
function RemindersCard({ v, rescheduleReminders }) {
  const [on, setOn] = useState(true);
  useEffect(() => { remindersOn(v.id).then(setOn); }, [v.id]);
  if (Platform.OS === 'web' || v.stage === 'showtime') return null;
  return (
    <Card>
      <Toggle on={on} title="Reminders on this phone" sub="Day before, 1 hour before doors, doors open, 10 minutes to showtime, and the reveal"
        onChange={async (val) => {
          setOn(val);
          await setRemindersOn(v.id, val);
          if (val) { const ok = await askPermission(); if (!ok) toast('Turn on notifications for Expo Go / Good Reel Hunting in iPhone Settings.', true); rescheduleReminders(); }
          else { await cancelReminders(v.id); toast('Reminders off for this night.'); }
        }} />
    </Card>
  );
}

function FamilyPanel({ v, act, rescheduleReminders, openGuide }) {
  const link = `${API_URL}/#/join/${v.code}`;
  const msg = `You're invited to ${v.title}! Arrive by ${fmtTime(v.arriveAt)} on ${fmtDay(v.startAt)}. Open the Good Reel Hunting app and enter code ${v.code} — or join on the web: ${link}`;
  return (
    <View style={{ gap: 16 }}>
      <Ticket kicker="INVITE CODE" big={v.code} style={{ alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: t.onInk, textAlign: 'center' }}>{link}</Text>
      </Ticket>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} title="Share invite" onPress={async () => {
          if (Platform.OS === 'web') { await Clipboard.setStringAsync(msg); toast('Invite copied — paste it in a text!'); return; }
          try { await Share.share({ message: msg }); } catch { /* cancelled */ }
        }} />
        <Button style={{ flex: 1 }} title="Copy code" kind="ghost" onPress={async () => { await Clipboard.setStringAsync(v.code); toast('Code copied!'); }} />
      </View>
      <Button kind="ghost" title="🎟️ My ticket & how it works" onPress={openGuide} />
      <RemindersCard v={v} rescheduleReminders={rescheduleReminders} />
      <Card>
        <H3>📺 SHOW IT ON THE TV</H3>
        <P small muted>On your TV's web browser, go to <B>{API_URL.replace(/^https?:\/\//, '')}/tv</B> and enter code <B>{v.code}</B>. Or open TV mode on this phone and AirPlay it to the TV.</P>
        <Button title="Open TV mode" kind="red" onPress={() => Linking.openURL(`${API_URL}/#/tv/${v.code}`)} />
      </Card>
      <Card style={{ gap: 0 }}>
        <H3 style={{ marginBottom: 4 }}>WHO'S COMING ({v.members.length})</H3>
        {v.members.map((m, i) => (
          <Row key={i} first={!i}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodySemi, color: t.ink, fontSize: 16 }}>{m.name}{m.isMe ? ' (you)' : ''}</Text>
              <Text style={{ fontFamily: fonts.body, color: t.muted, fontSize: 13 }}>{m.isHost ? 'Host' : 'Guest'}</Text>
            </View>
            {v.stage === 'planning' ? (m.picked ? <Pill tone="good">Picked ✓</Pill> : <Pill>Not yet</Pill>) : null}
          </Row>
        ))}
      </Card>
      {v.isHost ? (
        <Card>
          <H3>HOST SETTINGS</H3>
          <P small muted>Services: {v.settings.services.join(', ') || 'none'}{'\n'}Paid movies: {v.settings.allowPaid ? `yes, ${v.settings.priceCap === 'any' ? 'any price' : `up to $${v.settings.priceCap}`}` : 'no'}{'\n'}Highest rating: {v.settings.maxRating}</P>
          <P small muted>Theme (everyone sees it):</P>
          <ThemePicker value={v.theme} onChange={(id) => act('host', { op: 'setTheme', theme: id })} />
          <P small muted>The movie is revealed automatically at showtime. Everyone here early? You can start sooner:</P>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} small kind="ghost" title="Open doors early" disabled={v.stage !== 'planning'}
              onPress={() => confirmAsk('Open doors early?', 'This locks everyone\'s picks and starts the clues.', () => act('host', { op: 'openDoors' }))} />
            <Button style={{ flex: 1 }} small kind="red" title="Reveal movie now" disabled={v.stage === 'showtime'}
              onPress={() => confirmAsk('Reveal the movie now?', 'Everyone gets a 10-second countdown, then the movie is revealed.', () => act('host', { op: 'startNow' }))} />
          </View>
        </Card>
      ) : <P small muted center>Hosted by {v.hostName}</P>}
    </View>
  );
}
