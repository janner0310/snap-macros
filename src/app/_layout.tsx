import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { SyncManager } from '@/components/SyncManager';
import { migrate } from '@/db';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="snapmacros.db" onInit={migrate}>
      <StatusBar style="light" />
      <SyncManager />
      <Stack screenOptions={{ headerTintColor: colors.ink, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add" options={{ title: 'Add food', presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="photo" options={{ title: 'Photo', presentation: 'modal' }} />
      </Stack>
    </SQLiteProvider>
  );
}
