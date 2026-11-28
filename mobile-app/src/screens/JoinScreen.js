import { useState } from 'react';
import { TextInput, View, Text } from 'react-native';
import Screen from '../Screen';
import Logo from './Logo';
import { Button, Card, Field, toast } from '../components';
import { api, local } from '../api';
import { t, fonts } from '../theme';

export default function JoinScreen({ nav, params }) {
  const [code, setCode] = useState(params.code || '');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true);
    try {
      const r = await api('/api/join', { code, name });
      await local.saveNight(r.nightId, { token: r.token });
      nav.replace('night', { id: r.nightId });
    } catch (e) { toast(e.message, true); setBusy(false); }
  }
  return (
    <Screen onBack={nav.back}>
      <Logo tag="You're invited" />
      <Card>
        <View>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1, color: t.muted, marginBottom: 6 }}>INVITE CODE</Text>
          <TextInput
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            maxLength={6}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="ABC123"
            placeholderTextColor={t.placeholder}
            style={{ backgroundColor: t.bg2, borderWidth: 1.5, borderColor: t.line, borderRadius: 10, color: t.ink, fontFamily: 'BebasNeue_400Regular', fontSize: 36, letterSpacing: 10, textAlign: 'center', paddingVertical: 8 }}
          />
        </View>
        <Field label="Your name" value={name} onChangeText={setName} maxLength={40} placeholder="e.g. Grandpa Joe" />
        <Button title="Get my ticket" icon="🎟️" onPress={join} disabled={busy || code.length < 6 || !name.trim()} />
      </Card>
    </Screen>
  );
}
