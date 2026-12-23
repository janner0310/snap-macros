import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as WebBrowser from 'expo-web-browser';
import { ReminderManager } from '@/components/ReminderManager';
import { SyncManager } from '@/components/SyncManager';
import { ThemeRoot } from '@/components/ThemeRoot';
import { migrate } from '@/db';
import { colors } from '@/theme';

// On web, Google sign-in opens in a popup that loads this app at /auth-callback; this
// hands the result back to the main window and closes the popup. No-op on phones.
WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="snapmacros.db" onInit={migrate}>
      <SyncManager />
      <ReminderManager />
      <ThemeRoot>
        <AppStack />
      </ThemeRoot>
    </SQLiteProvider>
  );
}

/** The screens. A component of its own so its colors are read after the theme is applied. */
function AppStack() {
  return (
    <Stack screenOptions={{ headerTintColor: colors.ink, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="add" options={{ title: 'Add food', presentation: 'modal' }} />
      <Stack.Screen name="fits" options={{ title: 'What fits my macros?', presentation: 'modal' }} />
      <Stack.Screen name="avoid" options={{ title: 'Foods I avoid', presentation: 'modal' }} />
      <Stack.Screen name="scan" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="photo" options={{ title: 'Photo', presentation: 'modal' }} />
      <Stack.Screen name="entry" options={{ title: 'Food details', presentation: 'modal' }} />
      <Stack.Screen name="recipe" options={{ title: 'Recipe', presentation: 'modal' }} />
      <Stack.Screen name="supplements" options={{ title: 'My supplements', presentation: 'modal' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings', presentation: 'modal' }} />
      <Stack.Screen name="body" options={{ title: 'Body', presentation: 'modal' }} />
      <Stack.Screen name="water" options={{ title: 'Water', presentation: 'modal' }} />
      <Stack.Screen name="reminders" options={{ title: 'Reminders', presentation: 'modal' }} />
      <Stack.Screen name="wins" options={{ title: 'Your wins', presentation: 'modal' }} />
      <Stack.Screen name="plan" options={{ title: 'Your plan', presentation: 'modal' }} />
      <Stack.Screen name="welcome" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
      <Stack.Screen name="password" options={{ title: 'Password', presentation: 'modal' }} />
      <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
    </Stack>
  );
}
