// Applies the theme: picks light or dark (from the setting, or the phone), switches the
// palette, and redraws every screen when it changes so all colors update together.
import { DarkTheme, DefaultTheme, router, ThemeProvider, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { Platform, useColorScheme, View } from 'react-native';
import { loadThemeMode, takeReopen, useThemeMode } from '@/lib/themeMode';
import { colors, setActiveTheme, type ThemeName } from '@/theme';

export function ThemeRoot({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const phone = useColorScheme();
  const mode = useThemeMode();

  useEffect(() => {
    loadThemeMode(db).catch(() => {});
  }, [db]);

  const name: ThemeName = mode === 'dark' || (mode === 'system' && phone === 'dark') ? 'dark' : 'light';

  // After a switch from Settings the screens are rebuilt, so go back there (the web keeps its URL).
  useEffect(() => {
    const to = takeReopen();
    if (to && Platform.OS !== 'web') setTimeout(() => router.push(to as Href), 50);
  }, [name]);

  if (mode == null) return null; // a moment while the setting loads
  setActiveTheme(name);
  const base = name === 'dark' ? DarkTheme : DefaultTheme;
  const nav = {
    ...base,
    colors: { ...base.colors, primary: colors.accent, background: colors.bg, card: colors.card, text: colors.ink, border: colors.line, notification: colors.over },
  };
  return (
    <ThemeProvider value={nav}>
      <View key={name} style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
        {children}
      </View>
    </ThemeProvider>
  );
}
