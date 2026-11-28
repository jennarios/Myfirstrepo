import { Text, View } from 'react-native';
import { Marquee } from '../components';
import { t, fonts } from '../theme';

export default function Logo({ tag = 'Family Movie Night' }) {
  const glow = { textShadowColor: t.glow, textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } };
  return (
    <Marquee>
      <Text style={[{ fontFamily: fonts.display, fontSize: 28, letterSpacing: 4, color: t.bulb }, glow]}>Good Reel</Text>
      <Text style={[{ fontFamily: fonts.display, fontSize: 54, lineHeight: 64, color: t.bulb }, glow]}>Hunting</Text>
      <View style={{ backgroundColor: t.labelBg, borderRadius: 3, paddingHorizontal: 12, paddingTop: 3, marginTop: 6 }}>
        <Text style={{ fontFamily: fonts.num, fontSize: 18, letterSpacing: 5, color: t.labelFg }}>{tag.toUpperCase()}</Text>
      </View>
    </Marquee>
  );
}
