// "Your ticket" + "How tonight works" guide, and the Movie-tab checklist.
import { useRef, useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Animated, PanResponder } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, H2, H3, P, Pill, toast, buzz } from '../components';
import { fmtDay, fmtTime } from '../format';
import { t, fonts } from '../theme';

// ---------- the ticket ----------
export function AdmitTicket({ v }) {
  const cell = (label, value) => (
    <View style={{ width: '50%', paddingRight: 8, marginBottom: 9 }}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 1.4, color: t.ticketFg, opacity: 0.6 }}>{label.toUpperCase()}</Text>
      <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: t.ticketFg }}>{value}</Text>
    </View>
  );
  return (
    <View accessible accessibilityLabel={`Ticket for ${v.title}`} style={{ flexDirection: 'row', backgroundColor: t.ticketBg, borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}>
      <View style={{ position: 'absolute', left: -11, top: '50%', marginTop: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: t.bg, zIndex: 2 }} />
      <View style={{ position: 'absolute', right: -11, top: '50%', marginTop: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: t.bg, zIndex: 2 }} />
      <View style={{ flex: 1, paddingVertical: 16, paddingLeft: 22, paddingRight: 12 }}>
        <Text style={{ fontFamily: fonts.num, fontSize: 16, letterSpacing: 4, color: t.ticketKicker }}>{v.isHost ? 'HOST · ALL ACCESS' : 'ADMIT ONE'}</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: t.ticketFg, marginTop: 4, marginBottom: 12 }}>{v.title}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cell(v.isHost ? 'Host' : 'Guest', v.me.name)}
          {cell('Date', fmtDay(v.startAt))}
          {cell('Doors open', fmtTime(v.arriveAt))}
          {cell('Showtime', fmtTime(v.startAt))}
          {cell('Hosted by', v.hostName)}
          {cell('Seat', 'Comfy spot')}
        </View>
      </View>
      <View style={{ width: 58, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: t.ticketFg, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 }}>
        <Text style={{ fontFamily: fonts.num, fontSize: 14, letterSpacing: 2, color: t.ticketFg, transform: [{ rotate: '90deg' }], width: 110, textAlign: 'center', marginTop: 40 }}>No. {v.code}</Text>
        <View style={{ gap: 2 }}>
          {[3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 1].map((h, k) => <View key={k} style={{ width: 28, height: h, backgroundColor: t.ticketFg, opacity: 0.8 }} />)}
        </View>
      </View>
    </View>
  );
}

// ---------- the guide ----------
function steps(v) {
  const arrive = fmtTime(v.arriveAt), start = fmtTime(v.startAt);
  const list = [{ kind: 'ticket' }];
  if (v.isHost) list.push({ icon: '📨', title: 'Invite your family', body: `Share your invite code ${v.code}. Everyone who joins gets their own ticket and can play along.`, action: { label: 'Share invite', tab: 'family' } });
  list.push({ icon: '🤫', title: 'Pick your secret movie', body: 'Browse and drop one movie in the bucket. Nobody can see your pick — not even the host. If two or more people pick the same movie, it wins!' });
  if (v.features.snacks) list.push({ kind: 'snacks' });
  if (v.features.boardGames) list.push({ icon: '🎲', title: 'Vote on a board game', body: 'Suggest a game for while everyone arrives, or tap “I\'m in” on someone else\'s. The most votes wins.' });
  list.push({ icon: '⏰', title: `Arrive by ${arrive}`, body: `Watch the countdown! At ${arrive} the doors open and everyone's picks are locked in. We'll send you a reminder.` });
  if (v.features.games) list.push({ icon: '🕵️', title: 'Guess the movie', body: 'Once doors open, clues about the winning movie appear one at a time. Guess early for more points — and try Forehead Flicks in the Games tab!' });
  list.push({ icon: '🎬', title: 'Showtime!', body: v.isHost
    ? `At ${start} everyone gets a 10-second countdown, then the movie is revealed — automatically. You'll get a button to open it in your streaming app. Want it on the big screen? Use TV mode in the Family tab.`
    : `At ${start} everyone gets a 10-second countdown, then the movie is revealed. Grab your snack and get comfy!` });
  return list;
}

export function WelcomeGuide({ visible, v, act, onClose, onGoTab }) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [pop] = useState(() => new Animated.Value(0));
  const list = steps(v);
  const idx = Math.min(i, list.length - 1);
  const st = list[idx];
  const last = idx === list.length - 1;
  const go = (n) => { buzz.tap(); setI(Math.max(0, Math.min(list.length - 1, n))); };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderRelease: (_, g) => { if (g.dx < -50) setI((x) => x + 1); else if (g.dx > 50) setI((x) => Math.max(0, x - 1)); },
  })).current;
  const finish = () => { setI(0); onClose(); };

  let content;
  if (st.kind === 'ticket') {
    content = (
      <View style={{ gap: 18 }}>
        <Animated.View onLayout={() => Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6 }).start()}
          style={{ transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '0deg'] }) }], opacity: pop }}>
          <AdmitTicket v={v} />
        </Animated.View>
        <H2 style={{ textAlign: 'center' }}>{v.isHost ? 'You\'re hosting!' : 'You\'re in! 🎉'}</H2>
        <P muted center>Here's your ticket. Swipe through to see how tonight works.</P>
      </View>
    );
  } else if (st.kind === 'snacks') {
    const open = (v.snacks || []).filter((x) => !x.claimedBy).slice(0, 6);
    const mine = (v.snacks || []).filter((x) => x.mine);
    content = (
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 60, textAlign: 'center' }}>🍿</Text>
        <H2 style={{ textAlign: 'center' }}>Wanna bring a snack?</H2>
        <P muted center>Totally optional. Claim one and it's crossed off for everyone else.</P>
        {mine.length ? <View style={{ alignItems: 'center' }}><Pill tone="good">{`You're bringing ${mine.map((x) => x.name).join(' & ')}`}</Pill></View> : null}
        {open.length ? open.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderColor: t.line, borderStyle: 'dashed' }}>
            <Text style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 16, color: t.ink }}>{x.name}</Text>
            <Button small title="I'll bring it" onPress={async () => { if (await act('snack', { op: 'claim', id: x.id })) { buzz.success(); toast('Thanks! 🍿'); go(idx + 1); } }} />
          </View>
        )) : <P muted center>Everything is claimed — you can add more in the Snacks tab.</P>}
      </View>
    );
  } else {
    content = (
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 64, textAlign: 'center' }}>{st.icon}</Text>
        <H2 style={{ textAlign: 'center' }}>{st.title}</H2>
        <P center style={{ fontSize: 17, lineHeight: 25 }}>{st.body}</P>
        {st.action ? <Button kind="ghost" title={st.action.label} onPress={() => { finish(); onGoTab(st.action.tab); }} /> : null}
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={finish}>
      <View {...pan.panHandlers} style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16, paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.body, color: t.muted, fontSize: 14 }}>{idx + 1} of {list.length}</Text>
          <Pressable onPress={finish} hitSlop={12} accessibilityRole="button"><Text style={{ fontFamily: fonts.bodySemi, color: t.muted, fontSize: 15 }}>Skip</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 16, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          {content}
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 14 }}>
          {list.map((_, k) => <View key={k} style={{ height: 8, width: k === idx ? 22 : 8, borderRadius: 4, backgroundColor: k === idx ? t.gold : t.line }} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          {idx > 0 ? <Button style={{ flex: 1 }} kind="ghost" title="Back" onPress={() => go(idx - 1)} /> : null}
          <Button style={{ flex: 1 }} title={last ? (v.myPick ? 'Let\'s go! 🎬' : 'Pick my movie 🎬') : st.kind === 'snacks' ? 'Maybe later →' : 'Next →'}
            onPress={() => { if (last) { finish(); onGoTab('movie'); } else go(idx + 1); }} />
        </View>
      </View>
    </Modal>
  );
}

// ---------- checklist (Movie tab) ----------
export function Checklist({ v, onGoTab }) {
  const mySnack = (v.snacks || []).find((x) => x.mine);
  const items = [];
  if (v.isHost) items.push({ done: v.members.length > 1, text: v.members.length > 1 ? `Family invited (${v.members.length - 1} joined)` : 'Invite your family', tab: 'family' });
  items.push({ done: !!v.myPick, text: v.myPick ? 'Secret movie picked' : 'Pick your secret movie' });
  if (v.features.snacks) items.push({ done: !!mySnack, text: mySnack ? `Bringing ${mySnack.name}` : 'Bring a snack (optional)', tab: 'snacks' });
  items.push({ done: false, text: `Arrive by ${fmtTime(v.arriveAt)} on ${fmtDay(v.arriveAt)}` });
  return (
    <Card style={{ gap: 4 }}>
      <H3>YOUR CHECKLIST</H3>
      {items.map((it, k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
          <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: it.done ? t.good : t.line, backgroundColor: it.done ? t.good : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {it.done ? <Text style={{ color: '#0d1a10', fontFamily: fonts.bodyBold, fontSize: 12 }}>✓</Text> : null}
          </View>
          <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: it.done ? t.muted : t.ink }}>{it.text}</Text>
          {it.tab && !it.done ? <Button small kind="ghost" title="Go" onPress={() => onGoTab(it.tab)} /> : null}
        </View>
      ))}
    </Card>
  );
}
