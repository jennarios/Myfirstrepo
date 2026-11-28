import { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Screen from '../Screen';
import Logo from './Logo';
import { Button, Card, P } from '../components';
import { local } from '../api';
import { fmtDay, fmtTime } from '../format';
import { t, fonts } from '../theme';

export default function HomeScreen({ nav, focused }) {
  const [nights, setNights] = useState([]);
  // Refresh the list whenever you come back to this screen.
  useEffect(() => {
    if (!focused) return;
    local.nights().then((all) => setNights(Object.entries(all).sort((a, b) => (b[1].startAt || 0) - (a[1].startAt || 0))));
  }, [focused]);
  return (
    <Screen>
      <Logo />
      <P muted center style={{ marginTop: 8 }}>Everyone drops a secret pick in the bucket.{'\n'}Count down together. Reveal it at showtime.</P>
      <Button title="Host a movie night" icon="🎬" onPress={() => nav.push('host')} />
      <Button title="I have an invite code" icon="🎟️" kind="ghost" onPress={() => nav.push('join')} />
      {nights.length ? (
        <>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 2, color: t.muted, textAlign: 'center', marginTop: 10 }}>YOUR MOVIE NIGHTS</Text>
          <Card style={{ gap: 0, paddingVertical: 6 }}>
            {nights.map(([id, n], i) => (
              <Pressable key={id} onPress={() => nav.push('night', { id })} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line, borderStyle: 'dashed', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodySemi, color: t.ink, fontSize: 16 }}>{n.title || 'Movie night'}</Text>
                  <Text style={{ fontFamily: fonts.body, color: t.muted, fontSize: 13 }}>{n.startAt ? `${fmtDay(n.startAt)} · ${fmtTime(n.startAt)}` : ''}{n.isHost ? ' · You\'re hosting' : ''}</Text>
                </View>
                <Text style={{ color: t.gold, fontSize: 22 }}>›</Text>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
