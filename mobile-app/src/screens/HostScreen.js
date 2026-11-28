import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import Screen from '../Screen';
import { Button, Card, Chip, Field, H2, H3, P, Toggle, toast, buzz } from '../components';
import { api, local } from '../api';
import { ThemePicker } from './NightScreen';
import { fmtMinutes } from '../format';
import { t, fonts } from '../theme';

const SERVICES = [
  ['netflix', 'Netflix'], ['prime', 'Prime Video'], ['disney', 'Disney+'], ['hulu', 'Hulu'],
  ['max', 'Max'], ['appletv', 'Apple TV'], ['peacock', 'Peacock'], ['paramount', 'Paramount+'],
];
const CAPS = [['5', 'Up to $5'], ['12', 'Up to $12'], ['any', 'Any price (up to ~$25)']];
const SNACKS = ['Popcorn', 'Candy', 'Pizza', 'Nachos', 'Soda', 'Cookies', 'Pretzels', 'Ice cream'];

function TimeStepper({ label, minutes, onChange }) {
  const step = (d) => { buzz.tap(); onChange((minutes + d + 1440) % 1440); };
  const btn = (txt, d) => (
    <Pressable accessibilityLabel={`${label} ${d > 0 ? 'later' : 'earlier'}`} onPress={() => step(d)} hitSlop={6}
      style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: t.gold, fontSize: 22, fontFamily: fonts.bodySemi, lineHeight: 24 }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1, color: t.muted, marginBottom: 6 }}>{label.toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: t.bg2, borderRadius: 10, borderWidth: 1.5, borderColor: t.line, padding: 6 }}>
        {btn('−', -15)}
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, textAlign: 'center', fontFamily: fonts.num, fontSize: 24, color: t.ink }}>{fmtMinutes(minutes)}</Text>
        {btn('+', 15)}
      </View>
    </View>
  );
}

export default function HostScreen({ nav }) {
  const days = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 21 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
  }, []);
  const firstFri = days.findIndex((d) => d.getDay() === 5 && d.getDate() !== new Date().getDate());
  const [f, setF] = useState({
    hostName: '', title: 'Friday Movie Night', day: Math.max(0, firstFri), arrive: 16 * 60 + 30, start: 18 * 60,
    services: [], allowPaid: false, priceCap: '5', maxRating: 'PG-13', theme: 'marquee', snacks: true, boardGames: true, games: true, snackIdeas: [...SNACKS],
  });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const toggleIn = (k, v) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const [busy, setBusy] = useState(false);
  const daysRef = useRef(null);
  useEffect(() => {
    const id = setTimeout(() => daysRef.current?.scrollTo({ x: Math.max(0, f.day * 70 - 70), animated: false }), 50);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    const d = days[f.day];
    const at = (mins) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(mins / 60), mins % 60).getTime();
    const arriveAt = at(f.arrive), startAt = at(f.start);
    setBusy(true);
    try {
      const r = await api('/api/nights', {
        hostName: f.hostName, title: f.title, arriveAt, startAt, services: f.services,
        allowPaid: f.allowPaid, priceCap: f.priceCap, maxRating: f.maxRating, theme: f.theme,
        features: { snacks: f.snacks, boardGames: f.boardGames, games: f.games },
        snackIdeas: f.snacks ? f.snackIdeas : [],
      });
      await local.saveNight(r.nightId, { token: r.token, title: f.title, startAt, isHost: true });
      buzz.success();
      nav.replace('night', { id: r.nightId, justCreated: true });
    } catch (e) { toast(e.message, true); setBusy(false); }
  }

  return (
    <Screen onBack={nav.back}>
      <H2>Set up movie night</H2>
      <Card>
        <Field label="Your name" value={f.hostName} onChangeText={(v) => set('hostName', v)} maxLength={40} placeholder="e.g. Mom" />
        <Field label="Name this night" value={f.title} onChangeText={(v) => set('title', v)} maxLength={60} />
        <View>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1, color: t.muted, marginBottom: 6 }}>DATE</Text>
          <ScrollView ref={daysRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {days.map((d, i) => {
              const on = f.day === i;
              return (
                <Pressable key={i} onPress={() => { buzz.tap(); set('day', i); }} accessibilityState={{ selected: on }}
                  style={{ width: 62, paddingVertical: 8, borderRadius: 12, alignItems: 'center', borderWidth: 1.5, borderColor: on ? t.gold : t.line, backgroundColor: on ? t.gold : t.bg2 }}>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 11, color: on ? t.onGold : t.muted }}>{d.toLocaleDateString([], { weekday: 'short' }).toUpperCase()}</Text>
                  <Text style={{ fontFamily: fonts.num, fontSize: 28, color: on ? t.onGold : t.ink }}>{d.getDate()}</Text>
                  <Text style={{ fontFamily: fonts.body, fontSize: 11, color: on ? t.onGold : t.muted }}>{d.toLocaleDateString([], { month: 'short' })}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TimeStepper label="Arrive by" minutes={f.arrive} onChange={(v) => set('arrive', v)} />
          <TimeStepper label="Movie starts" minutes={f.start} onChange={(v) => set('start', v)} />
        </View>
        <P small muted>The countdown runs to arrival, then to showtime. While everyone's at the house there are games and the "guess the movie" challenge.</P>
      </Card>

      <Card>
        <H3>Your streaming services</H3>
        <P small muted>Guests only see movies you can play. They never see which app a movie is on.</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SERVICES.map(([k, label]) => <Chip key={k} label={label} on={f.services.includes(k)} onPress={() => toggleIn('services', k)} />)}
        </View>
      </Card>

      <Card>
        <Toggle on={f.allowPaid} onChange={(v) => set('allowPaid', v)} title="Allow movies that cost extra" sub="Rentals or purchases on top of your subscriptions" />
        {f.allowPaid ? (
          <>
            <P small muted>If a paid movie wins, how much are you willing to spend?</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CAPS.map(([k, label]) => <Chip key={k} label={label} on={f.priceCap === k} onPress={() => set('priceCap', k)} />)}
            </View>
            <P small muted>Guests won't see prices — only you will, if a paid movie wins.</P>
          </>
        ) : null}
      </Card>

      <Card>
        <H3>Pick a theme</H3>
        <P small muted>Everyone's phone (and the TV) will match.</P>
        <ThemePicker value={f.theme} onChange={(id) => set('theme', id)} />
      </Card>

      <Card>
        <H3>Highest rating allowed</H3>
        <P small muted>Movies rated above this won't show up for anyone.</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['G', 'PG', 'PG-13', 'R'].map((r) => <Chip key={r} label={r} on={f.maxRating === r} onPress={() => set('maxRating', r)} />)}
        </View>
      </Card>

      <Card>
        <H3>Extras</H3>
        <Toggle on={f.snacks} onChange={(v) => set('snacks', v)} title="Snack sign-up" sub="People claim what they'll bring" />
        {f.snacks ? (
          <>
            <P small muted>Starter snack ideas (tap to remove — guests can add more):</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SNACKS.map((sn) => <Chip key={sn} label={sn} on={f.snackIdeas.includes(sn)} onPress={() => toggleIn('snackIdeas', sn)} />)}
            </View>
          </>
        ) : null}
        <Toggle on={f.boardGames} onChange={(v) => set('boardGames', v)} title="Board game vote" sub="Suggest games, everyone votes" />
        <Toggle on={f.games} onChange={(v) => set('games', v)} title="Party games" sub="Forehead Flicks and Guess the Movie" />
      </Card>

      <Button title="Create movie night →" onPress={create} disabled={busy} />
    </Screen>
  );
}
