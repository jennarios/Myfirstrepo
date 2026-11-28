import { ScrollView, View, Pressable, Text, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t, fonts } from './theme';

// Standard scrolling page with safe-area padding and an optional back link.
export default function Screen({ children, onBack, bottomPad = 40, scrollRef }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + bottomPad, paddingHorizontal: 16, gap: 16, maxWidth: 600, width: '100%', alignSelf: 'center' }}
      >
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" hitSlop={10}>
            <Text style={{ fontFamily: fonts.bodySemi, color: t.muted, fontSize: 15 }}>← Back</Text>
          </Pressable>
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
