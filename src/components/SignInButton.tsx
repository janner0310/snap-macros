// "Sign in" shown where the AI needs an account; goes straight to the Account tab.
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, themed } from '@/theme';

export function SignInButton() {
  const go = () => {
    if (router.canDismiss()) router.dismissAll(); // close the photo screen first
    router.navigate('/account');
  };
  return (
    <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.8 }]} onPress={go} accessibilityRole="button" accessibilityHint="Opens the Account tab">
      <Text style={s.text}>Sign in</Text>
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    btn: { alignSelf: 'center', marginTop: 10, height: 44, paddingHorizontal: 28, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    text: { color: colors.white, fontSize: 15, fontWeight: '700' },
  }),
);
