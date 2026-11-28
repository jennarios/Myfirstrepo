import { useEffect, useState, useCallback } from 'react';
import { View, BackHandler, StyleSheet, Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Limelight_400Regular } from '@expo-google-fonts/limelight/400Regular';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue/400Regular';
import { WorkSans_400Regular } from '@expo-google-fonts/work-sans/400Regular';
import { WorkSans_500Medium } from '@expo-google-fonts/work-sans/500Medium';
import { WorkSans_600SemiBold } from '@expo-google-fonts/work-sans/600SemiBold';
import { WorkSans_700Bold } from '@expo-google-fonts/work-sans/700Bold';
import { VT323_400Regular } from '@expo-google-fonts/vt323/400Regular';
import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular';
import { Jost_500Medium } from '@expo-google-fonts/jost/500Medium';
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold';
import { CormorantGaramond_600SemiBold_Italic } from '@expo-google-fonts/cormorant-garamond/600SemiBold_Italic';
import { t, applyTheme } from './src/theme';
import { ToastHost, rebuildStyles } from './src/components';
import HomeScreen from './src/screens/HomeScreen';
import HostScreen from './src/screens/HostScreen';
import JoinScreen from './src/screens/JoinScreen';
import NightScreen from './src/screens/NightScreen';
import ForeheadFlicks from './src/screens/ForeheadFlicks';
import { setupNotifications, onReminderTap } from './src/notifications';

// Forehead Flicks is a full screen (not a pop-up) so it can turn sideways on iPhone.
const ForeheadScreen = ({ nav, params }) => <ForeheadFlicks movies={params.movies || []} onClose={nav.back} />;
const SCREENS = { home: HomeScreen, host: HostScreen, join: JoinScreen, night: NightScreen, forehead: ForeheadScreen };

export default function App() {
  const [fontsLoaded] = useFonts({ Limelight_400Regular, BebasNeue_400Regular, WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold, WorkSans_700Bold, VT323_400Regular, Jost_400Regular, Jost_500Medium, Jost_600SemiBold, CormorantGaramond_600SemiBold_Italic });
  const [stack, setStack] = useState([{ name: 'home', params: {} }]);
  // Changing theme redraws every screen (they keep their place in the stack).
  const [themeVersion, setThemeVersion] = useState(0);
  const setTheme = useCallback((name) => {
    if (applyTheme(name)) { rebuildStyles(); setThemeVersion((x) => x + 1); }
  }, []);
  const topName = stack[stack.length - 1].name;
  useEffect(() => { if (topName === 'home' || topName === 'host' || topName === 'join') setTheme('marquee'); }, [topName, setTheme]);

  // Reminders: show them, and open the right movie night when one is tapped.
  useEffect(() => {
    setupNotifications();
    return onReminderTap((id) => setStack([{ name: 'home', params: {} }, { name: 'night', params: { id } }]));
  }, []);

  // The app stays upright; only Forehead Flicks turns sideways.
  useEffect(() => {
    if (Platform.OS !== 'web') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);

  const nav = {
    push: (name, params = {}) => setStack((st) => [...st, { name, params }]),
    replace: (name, params = {}) => setStack((st) => [...st.slice(0, -1), { name, params }]),
    home: () => setStack([{ name: 'home', params: {} }]),
    back: () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)),
    canGoBack: stack.length > 1,
    setTheme,
  };

  const onBack = useCallback(() => {
    if (stack.length > 1) { setStack((st) => st.slice(0, -1)); return true; }
    return false;
  }, [stack.length]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, [onBack]);


  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style={t.statusBar} />
        {/* Screens underneath stay mounted (hidden), so going back keeps your place. */}
        {fontsLoaded ? stack.map((entry, i) => {
          const Screen = SCREENS[entry.name];
          const isTop = i === stack.length - 1;
          return (
            <View key={`${i}-${entry.name}-${themeVersion}`} style={[StyleSheet.absoluteFill, !isTop && { display: 'none' }]}>
              <Screen nav={nav} params={entry.params} focused={isTop} />
            </View>
          );
        }) : null}
        <ToastHost />
      </View>
    </SafeAreaProvider>
  );
}

const styles = { get root() { return { flex: 1, backgroundColor: t.bg }; } };
