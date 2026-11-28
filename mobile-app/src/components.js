import { useEffect, useState } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet, Platform, Animated, Image } from 'react-native';
import { metaLine } from './format';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { t, fonts } from './theme';

export const buzz = {
  tap: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
  medium: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  error: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
};

// ---------- Marquee with chasing light bulbs ----------
const SPACING = 20, INSET = 9, BULB = 8;
function bulbPositions(w, h) {
  const pts = [];
  const nx = Math.max(2, Math.round((w - INSET * 2) / SPACING));
  const ny = Math.max(2, Math.round((h - INSET * 2) / SPACING));
  const dx = (w - INSET * 2) / nx, dy = (h - INSET * 2) / ny;
  for (let i = 0; i < nx; i++) pts.push([INSET + i * dx, INSET]);              // top, left→right
  for (let i = 0; i < ny; i++) pts.push([w - INSET, INSET + i * dy]);          // right, top→bottom
  for (let i = 0; i < nx; i++) pts.push([w - INSET - i * dx, h - INSET]);      // bottom, right→left
  for (let i = 0; i < ny; i++) pts.push([INSET, h - INSET - i * dy]);          // left, bottom→top
  return pts;
}

export function Marquee({ children, style, fast = false }) {
  const [size, setSize] = useState(null);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setPhase((p) => 1 - p), fast ? 350 : 900);
    return () => clearInterval(id);
  }, [fast]);
  return (
    <View style={[s.marqueeOuter, style]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      <LinearGradient colors={t.marquee} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={StyleSheet.absoluteFill} />
      {t.bulbs && size && bulbPositions(size.width - 8, size.height - 8).map(([x, y], i) => {
        const lit = (i + phase) % 2 === 0;
        return <View key={i} style={[s.bulb, { left: x - BULB / 2, top: y - BULB / 2 }, lit ? s.bulbOn : s.bulbOff]} />;
      })}
      <View style={s.marqueeInner}>{children}</View>
    </View>
  );
}

// ---------- Text helpers ----------
export const H2 = ({ children, style }) => <Text style={[s.h2, style]}>{children}</Text>;
export const H3 = ({ children, style }) => <Text style={[s.h3, style]}>{children}</Text>;
export const P = ({ children, style, muted, small, center }) => (
  <Text style={[s.p, muted && { color: t.muted }, small && { fontSize: 14 }, center && { textAlign: 'center' }, style]}>{children}</Text>
);
export const B = ({ children }) => <Text style={{ fontFamily: fonts.bodyBold }}>{children}</Text>;

// ---------- Buttons ----------
export function Button({ title, onPress, kind = 'gold', small, disabled, style, icon }) {
  const k = { gold: [s.btnGold, s.btnGoldText], red: [s.btnRed, s.btnRedText], ghost: [s.btnGhost, s.btnGhostText], good: [s.btnGood, s.btnRedText] }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => { buzz.tap(); onPress?.(); }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, k[0], disabled && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.97 }] }, style]}
    >
      <Text style={[s.btnText, small && { fontSize: 14 }, k[1]]}>{icon ? `${icon}  ` : ''}{title}</Text>
    </Pressable>
  );
}

// ---------- Cards ----------
export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;

export function Ticket({ kicker, big, children, style }) {
  return (
    <View style={[s.ticket, style]}>
      <View style={[s.notch, { left: -10 }]} />
      <View style={[s.notch, { right: -10 }]} />
      {kicker ? <Text style={s.ticketKicker}>{kicker}</Text> : null}
      {big ? <Text style={s.ticketBig}>{big}</Text> : null}
      {typeof children === 'string' ? <Text style={s.ticketText}>{children}</Text> : children}
    </View>
  );
}

export function Notice({ children, tone = 'gold' }) {
  return <View style={[s.notice, tone === 'red' && { borderLeftColor: t.bad, backgroundColor: 'rgba(255,85,96,0.08)' }]}>{typeof children === 'string' ? <P>{children}</P> : children}</View>;
}

// ---------- Inputs ----------
export function Field({ label, style, ...props }) {
  return (
    <View style={style}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={t.placeholder} style={s.input} {...props} />
    </View>
  );
}

export function Chip({ label, on, onPress }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => { buzz.tap(); onPress(); }} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && { color: t.onGold }]}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({ on, onChange, title, sub }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => { buzz.tap(); onChange(!on); }} style={s.toggleRow}>
      <View style={[s.sw, on && { backgroundColor: t.gold }]}><View style={[s.knob, on && { transform: [{ translateX: 20 }] }]} /></View>
      <View style={{ flex: 1 }}>
        <Text style={[s.p, { fontFamily: fonts.bodySemi }]}>{title}</Text>
        {sub ? <Text style={[s.p, { color: t.muted, fontSize: 14 }]}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

export const Pill = ({ children, tone }) => (
  <View style={[s.pill, tone === 'gold' && { backgroundColor: t.gold, borderColor: t.gold }, tone === 'good' && { backgroundColor: 'rgba(127,200,138,0.15)', borderColor: 'rgba(127,200,138,0.4)' }]}>
    <Text style={[s.pillText, tone === 'gold' && { color: t.onGold }, tone === 'good' && { color: t.good }]}>{children}</Text>
  </View>
);

// ---------- Posters (generated art — sample catalog has no images) ----------
function hue(str) { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
export function Poster({ movie, selected, badge, big, onPress, style }) {
  const h = hue(movie.id);
  const [imgFailed, setImgFailed] = useState(false);
  const showImg = movie.poster && !imgFailed;
  const Body = showImg ? (
    // Real poster art (from TMDB). If it fails to load, fall back to the generated card.
    <View style={[s.poster, big && s.posterBigImg, selected && s.posterSel, style, { padding: 0, backgroundColor: t.panel2 }]}>
      <Image source={{ uri: movie.poster }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setImgFailed(true)} accessibilityIgnoresInvertColors />
      {badge ? <View style={s.badge}><Text style={s.badgeText}>{badge}</Text></View> : null}
    </View>
  ) : (
    <LinearGradient colors={[`hsl(${h}, 55%, 38%)`, `hsl(${(h + 40) % 360}, 60%, 16%)`]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={[s.poster, big && s.posterBig, selected && s.posterSel, style]}>
      {badge ? <View style={s.badge}><Text style={s.badgeText}>{badge}</Text></View> : null}
      <Text style={[s.pGenre, big && { fontSize: 13 }]}>{movie.genre.toUpperCase()}</Text>
      <View>
        <Text style={[s.pTitle, big && { fontSize: 44, lineHeight: 46 }]} numberOfLines={big ? 3 : 4}>{movie.title.toUpperCase()}</Text>
        <Text style={[s.pMeta, big && { fontSize: 13 }]}>{metaLine(movie)}</Text>
      </View>
    </LinearGradient>
  );
  if (!onPress) return Body;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Pick ${movie.title}`} onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.85 }, style]}>{Body}</Pressable>;
}

// ---------- Toast ----------
let showToast = () => {};
export const toast = (msg, err = false) => showToast(msg, err);
export function ToastHost() {
  const [msg, setMsg] = useState(null);
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let timer;
    showToast = (m, err) => {
      if (err) buzz.error();
      setMsg({ m, err });
      Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
      clearTimeout(timer);
      timer = setTimeout(() => Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start(() => setMsg(null)), 2600);
    };
    return () => clearTimeout(timer);
  }, [anim]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={[s.toast, msg.err && { backgroundColor: t.bad }, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
      <Text style={[s.toastText, msg.err && { color: '#fff' }]}>{msg.m}</Text>
    </Animated.View>
  );
}

// Styles are rebuilt whenever the theme changes (see rebuildStyles).
const buildStyles = () => StyleSheet.create({
  marqueeOuter: { borderRadius: 18, borderWidth: 4, borderColor: t.marqueeBorder, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  marqueeInner: { paddingVertical: 32, paddingHorizontal: 28, alignItems: 'center' },
  bulb: { position: 'absolute', width: BULB, height: BULB, borderRadius: BULB / 2 },
  bulbOn: { backgroundColor: t.bulb, borderWidth: 1.5, borderColor: t.bulbGlow, shadowColor: t.bulbGlow, shadowOpacity: 1, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  bulbOff: { backgroundColor: t.bulbOff },

  h2: { fontFamily: fonts.display, fontSize: 26, color: t.goldSoft },
  h3: { fontFamily: fonts.num, fontSize: 24, letterSpacing: 1.4, color: t.gold },
  p: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: t.ink },
  label: { fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: t.muted, marginBottom: 6 },

  btn: { borderRadius: 999, paddingVertical: 14, paddingHorizontal: 22, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14, minHeight: 38 },
  btnText: { fontFamily: fonts.bodySemi, fontSize: 16, textAlign: 'center' },
  btnGold: { backgroundColor: t.gold, borderBottomWidth: 4, borderBottomColor: t.goldDark },
  btnGoldText: { color: t.onGold },
  btnRed: { backgroundColor: t.redBright, borderBottomWidth: 4, borderBottomColor: '#4a0709' },
  btnRedText: { color: t.ink },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: t.line },
  btnGhostText: { color: t.ink },
  btnGood: { backgroundColor: '#2f8a45', borderBottomWidth: 4, borderBottomColor: '#18512a' },

  card: { backgroundColor: t.panel, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 18, gap: 12 },
  ticket: { backgroundColor: t.ticketBg, borderRadius: 10, paddingVertical: 18, paddingHorizontal: 22, overflow: 'hidden' },
  notch: { position: 'absolute', top: '50%', marginTop: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: t.bg },
  ticketKicker: { fontFamily: fonts.num, fontSize: 17, letterSpacing: 3, color: t.ticketKicker },
  ticketBig: { fontFamily: fonts.num, fontSize: 42, letterSpacing: 4, color: t.ticketFg, lineHeight: 46 },
  ticketText: { fontFamily: fonts.body, fontSize: 16, color: t.ticketFg },
  notice: { borderLeftWidth: 4, borderLeftColor: t.gold, backgroundColor: 'rgba(244,182,63,0.08)', padding: 14, borderTopRightRadius: 10, borderBottomRightRadius: 10 },

  input: { backgroundColor: t.bg2, borderWidth: 1.5, borderColor: t.line, color: t.ink, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.bodyMed, fontSize: 16, minHeight: 50 },
  chip: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.bg2 },
  chipOn: { backgroundColor: t.gold, borderColor: t.gold },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 14, color: t.ink },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  sw: { width: 48, height: 28, borderRadius: 14, backgroundColor: t.line, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: t.ink },
  pill: { paddingVertical: 3, paddingHorizontal: 9, borderRadius: 99, borderWidth: 1, borderColor: t.line, backgroundColor: t.bg2 },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.muted },

  poster: { aspectRatio: 2 / 3, borderRadius: 8, padding: 8, justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  posterBig: { aspectRatio: undefined, minHeight: 230, padding: 16 },
  posterBigImg: { width: 220, alignSelf: 'center' },
  posterSel: { borderWidth: 3, borderColor: t.gold },
  pGenre: { fontFamily: fonts.bodySemi, fontSize: 9, letterSpacing: 1.4, color: 'rgba(247,234,208,0.8)' },
  pTitle: { fontFamily: fonts.num, fontSize: 21, lineHeight: 21, color: t.ink, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  pMeta: { fontFamily: fonts.body, fontSize: 10, color: 'rgba(247,234,208,0.85)', marginTop: 4 },
  badge: { position: 'absolute', top: 6, right: 6, backgroundColor: t.gold, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 2, zIndex: 2 },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 10, color: t.onGold },

  toast: { position: 'absolute', left: 24, right: 24, bottom: 110, backgroundColor: t.ticketBg, borderRadius: 12, padding: 14, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16, elevation: 12 },
  toastText: { fontFamily: fonts.bodySemi, fontSize: 15, color: t.ticketFg, textAlign: 'center' },
});

export let s = buildStyles();
export function rebuildStyles() { s = buildStyles(); }
