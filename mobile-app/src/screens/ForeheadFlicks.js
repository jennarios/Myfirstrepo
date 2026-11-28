import { useEffect, useRef, useState } from 'react';
import { View, Text, Platform, ScrollView, useWindowDimensions } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Accelerometer } from 'expo-sensors';
import { Button, P, Pill, buzz } from '../components';
import { t, fonts } from '../theme';

const ROUND = 60;

// Phone-on-forehead charades. Tilt the screen toward the floor = got it,
// toward the ceiling = pass. Buttons work too.
export default function ForeheadFlicks({ movies, onClose }) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState('intro'); // intro | ready | play | done
  const [count, setCount] = useState(3);
  const [deck] = useState(() => [...movies].sort(() => Math.random() - 0.5));
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(ROUND);
  const [results, setResults] = useState([]);
  const [flash, setFlash] = useState(null);
  const ready = useRef(true);
  const answer = useRef(() => {});
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  // Backup for when iPhone won't turn the screen (e.g. rotation lock is on):
  // we turn the game ourselves based on which edge of the phone is pointing down.
  const { width: winW, height: winH } = useWindowDimensions();
  const [turn, setTurn] = useState(0); // 0 = upright, 90 / -90 = sideways

  // Turn sideways for the game (phone held landscape on the forehead), upright again when closed.
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); };
  }, []);

  // 3-2-1 so you have time to put the phone on your forehead.
  const getReady = () => { buzz.medium(); ready.current = false; setCount(3); setPhase('ready'); };
  useEffect(() => {
    if (phase !== 'ready') return undefined;
    const id = setInterval(() => setCount((c) => {
      if (c <= 1) { clearInterval(id); buzz.success(); setPhase('play'); return 0; }
      buzz.tap(); return c - 1;
    }), 1000);
    return () => clearInterval(id);
  }, [phase]);

  answer.current = (ok) => {
    if (phase !== 'play' || i >= deck.length) return;
    ok ? buzz.success() : buzz.medium();
    setFlash(ok ? 'good' : 'pass');
    setTimeout(() => setFlash(null), 350);
    setResults((r) => [...r, { title: deck[i].title, ok }]);
    if (i + 1 >= deck.length) setPhase('done'); else setI(i + 1);
  };

  useEffect(() => {
    if (phase !== 'play') return undefined;
    const timer = setInterval(() => setLeft((l) => {
      if (l <= 1) { clearInterval(timer); setPhase('done'); buzz.success(); return 0; }
      return l - 1;
    }), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    Accelerometer.setUpdateInterval(120);
    const flip = Platform.OS === 'android' ? -1 : 1; // Android reports the opposite sign
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const xx = x * flip, yy = y * flip, zz = z * flip;
      // Which way is the phone turned?
      if (Math.abs(xx) > 0.7) setTurn(xx < 0 ? 90 : -90);
      else if (Math.abs(yy) > 0.7) setTurn(0);
      // Tilt to answer (only while playing).
      if (phaseRef.current !== 'play') return;
      if (ready.current && zz > 0.75) { ready.current = false; answer.current(true); }
      else if (ready.current && zz < -0.75) { ready.current = false; answer.current(false); }
      else if (Math.abs(zz) < 0.35) ready.current = true;
    });
    return () => sub.remove();
  }, []);

  const score = results.filter((r) => r.ok).length;
  const bg = flash === 'good' ? '#1f5c2e' : flash === 'pass' ? '#5c1f24' : t.bg;
  // If the screen is still upright but the phone is sideways, draw the game turned.
  const selfTurn = winH > winW && turn !== 0 ? turn : 0;
  const wrap = selfTurn
    ? { position: 'absolute', width: winH, height: winW, left: (winW - winH) / 2, top: (winH - winW) / 2, transform: [{ rotate: `${selfTurn}deg` }], backgroundColor: bg, paddingVertical: 14, paddingLeft: insets.top + 12, paddingRight: insets.bottom + 12 }
    : { flex: 1, backgroundColor: bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingLeft: insets.left + 16, paddingRight: insets.right + 16 };
  const big = { fontFamily: fonts.num, fontSize: 64, lineHeight: 64, color: t.bulb, textAlign: 'center', textShadowColor: 'rgba(255,200,100,0.45)', textShadowRadius: 20, textShadowOffset: { width: 0, height: 0 } };

  if (phase === 'intro') {
    return (
      <View style={wrap}>
        <Button title="✕ Close" kind="ghost" small style={{ alignSelf: 'flex-start' }} onPress={onClose} />
        <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
          <Text style={big}>FOREHEAD FLICKS</Text>
          <P center>Put the phone on your forehead, screen facing out.{'\n'}Everyone else acts out the movie — no saying the title!</P>
          <P center muted>Tilt down = got it 👇{'\n'}Tilt up = pass 👆</P>
        </View>
        <Button title={`Start — ${ROUND} seconds`} onPress={getReady} />
      </View>
    );
  }
  if (phase === 'ready') {
    return (
      <View style={wrap}>
        <Button title="✕ Close" kind="ghost" small style={{ alignSelf: 'flex-start' }} onPress={onClose} />
        <View style={{ flex: 1, justifyContent: 'center', gap: 10 }}>
          <Text style={[big, { fontSize: 120, lineHeight: 120 }]}>{count}</Text>
          <P center>Phone on your forehead!</P>
        </View>
      </View>
    );
  }
  if (phase === 'done') {
    return (
      <View style={wrap}>
        <Text style={[big, { marginTop: 4 }]}>{score} POINT{score === 1 ? '' : 'S'}!</Text>
        <ScrollView style={{ flex: 1, marginTop: 12 }} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
          {results.map((r, k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ flex: 1, fontFamily: fonts.bodyMed, color: t.ink, fontSize: 16 }} numberOfLines={1}>{r.title}</Text>
              <Pill tone={r.ok ? 'good' : undefined}>{r.ok ? 'Got it' : 'Passed'}</Pill>
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} title="Play again" onPress={() => { setI(0); setResults([]); setLeft(ROUND); getReady(); }} />
          <Button style={{ flex: 1 }} title="Done" kind="ghost" onPress={onClose} />
        </View>
      </View>
    );
  }
  return (
    <View style={wrap}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button title="✕ Quit" kind="ghost" small onPress={onClose} />
        <Text style={{ fontFamily: fonts.num, fontSize: 44, color: left <= 10 ? t.bad : t.gold }}>{left}</Text>
        <Pill tone="gold">{score} pts</Pill>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={[big, { fontSize: 72, lineHeight: 72 }]} adjustsFontSizeToFit numberOfLines={4}>{deck[i]?.title.toUpperCase()}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button style={{ flex: 1, minHeight: 64 }} kind="ghost" title="Pass" onPress={() => answer.current(false)} />
        <Button style={{ flex: 1, minHeight: 64 }} kind="good" title="Got it!" onPress={() => answer.current(true)} />
      </View>
    </View>
  );
}
