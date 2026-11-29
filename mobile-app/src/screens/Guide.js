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

// ---------- the intro: your ticket, then tonight's plan ----------
function planItems(v) {
  const items = [];
  if (v.isHost) items.push({ icon: '📨', text: 'Invite your family', sub: `Share code ${v.code}` });
  items.push({ icon: '🤫', text: 'Pick your secret movie', sub: 'Nobody sees it. Same picks win!' });
  if (v.features.snacks) items.push({ icon: '🍿', text: 'Bring a snack', sub: 'Optional' });
  if (v.features.boardGames) items.push({ icon: '🎲', text: 'Vote on a board game', sub: 'Optional' });
  items.push({ icon: '⏰', text: `Arrive by ${fmtTime(v.arriveAt)}`, sub: `${fmtDay(v.arriveAt)} — picks lock when doors open` });
  items.push({ icon: '🎬', text: `Showtime at ${fmtTime(v.startAt)}`, sub: v.features.games ? 'Guess the movie from clues, then the big reveal' : 'Countdown, then the big reveal' });
  return items;
}

export function WelcomeGuide({ visible, v, onClose, onStart }) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [pop] = useState(() => new Animated.Value(0));
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderRelease: (_, g) => { if (g.dx < -50) setI(1); else if (g.dx > 50) setI(0); },
  })).current;
  const start = () => { setI(0); onClose(); onStart(); };
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={start}>
      <View {...pan.panHandlers} style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16, paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Pressable onPress={start} hitSlop={12} accessibilityRole="button"><Text style={{ fontFamily: fonts.bodySemi, color: t.muted, fontSize: 15 }}>Skip</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 16, maxWidth: 520, width: '100%', alignSelf: 'center', gap: 14 }}>
          {i === 0 ? (
            <>
              <Animated.View onLayout={() => Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6 }).start()}
                style={{ transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '0deg'] }) }], opacity: pop }}>
                <AdmitTicket v={v} />
              </Animated.View>
              <H2 style={{ textAlign: 'center', marginTop: 8 }}>{v.isHost ? 'You\'re hosting!' : 'You\'re in! 🎉'}</H2>
              <P muted center>Here's your ticket to {v.title}.</P>
            </>
          ) : (
            <>
              <H2 style={{ textAlign: 'center' }}>Tonight's plan</H2>
              {planItems(v).map((it, k) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.panel, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 12 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: t.gold, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: fonts.num, fontSize: 17, color: t.onGold }}>{k + 1}</Text>
                  </View>
                  <Text style={{ fontSize: 24 }}>{it.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: t.ink }}>{it.text}</Text>
                    <Text style={{ fontFamily: fonts.body, fontSize: 13, color: t.muted }}>{it.sub}</Text>
                  </View>
                </View>
              ))}
            </>
          )}
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 14 }}>
          {[0, 1].map((k) => <View key={k} style={{ height: 8, width: k === i ? 22 : 8, borderRadius: 4, backgroundColor: k === i ? t.gold : t.line }} />)}
        </View>
        <Button style={{ maxWidth: 520, width: '100%', alignSelf: 'center' }} title={i === 0 ? 'See tonight\'s plan →' : 'Let\'s get started →'}
          onPress={() => { buzz.tap(); if (i === 0) setI(1); else start(); }} />
      </View>
    </Modal>
  );
}

// ---------- "Up next": one step at a time after picking a movie ----------
// order: pick -> snack -> board -> done. Returns the next step that still applies.
export function nextStep(after, v) {
  const order = ['pick', 'snack', 'board', 'done'];
  let k = order.indexOf(after) + 1;
  const wanted = (step) => (step === 'snack' ? v.features.snacks && !(v.snacks || []).some((x) => x.mine)
    : step === 'board' ? v.features.boardGames && !(v.boardGames || []).some((g) => g.mine) : true);
  while (k < order.length - 1 && !wanted(order[k])) k++;
  return order[k];
}

export function UpNextSheet({ step, after, v, onGo, onSkip, onDone }) {
  const insets = useSafeAreaInsets();
  if (!step) return null;
  const lead = after === 'pick' ? 'Your movie is in the bucket! 🤫' : after === 'snack' ? 'Snack sorted! 🍿' : after === 'board' ? 'Vote counted! 🎲' : '';
  const card = {
    snack: { ic: '🍿', title: 'Up next: wanna bring a snack?', body: 'Totally optional — claim one so nobody doubles up.', tab: 'snacks', btn: 'Pick a snack' },
    board: { ic: '🎲', title: 'Up next: vote on a board game?', body: 'For while everyone arrives. Suggest one or join someone else\'s.', tab: 'board', btn: 'Vote' },
    done: { ic: '🎉', title: 'You\'re all set!', body: `See you at ${fmtTime(v.arriveAt)} on ${fmtDay(v.arriveAt)}. Keep an eye on the countdown!`, tab: null, btn: 'Got it' },
  }[step];
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 40, paddingHorizontal: 12, paddingBottom: insets.bottom + 12 }}>
      <View accessibilityRole="alert" style={{ backgroundColor: t.panel, borderWidth: 1.5, borderColor: t.gold, borderRadius: 18, padding: 16, gap: 12, maxWidth: 540, width: '100%', alignSelf: 'center' }}>
        {lead ? <Text style={{ fontFamily: fonts.bodyBold, color: t.good, fontSize: 15 }}>{lead}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Text style={{ fontSize: 34 }}>{card.ic}</Text>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: fonts.bodyBold, color: t.ink, fontSize: 17 }}>{card.title}</Text>
            <P small muted>{card.body}</P>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {card.tab ? <Button style={{ flex: 1 }} kind="ghost" title="Skip" onPress={() => onSkip(step)} /> : null}
          <Button style={{ flex: 1 }} title={card.btn} onPress={() => (card.tab ? onGo(card.tab) : onDone())} />
        </View>
      </View>
    </View>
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
