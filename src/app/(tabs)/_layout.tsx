import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, themed } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Filled icon in a soft pill when the tab is selected, outline otherwise. */
const icon = (on: IconName, off: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View style={[s.pill, focused && s.pillOn]}>
        <Ionicons name={focused ? on : off} size={22} color={typeof color === 'string' ? color : undefined} />
      </View>
    );
  };

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 10);
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.mute,
        tabBarStyle: { height: 64 + bottom, paddingTop: 6, paddingBottom: bottom, borderTopColor: colors.line, backgroundColor: colors.card },
        // More room to type; on iPhone the keyboard already covers the tabs.
        tabBarHideOnKeyboard: Platform.OS === 'android',
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: '600', marginTop: 4 },
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', headerShown: false, tabBarIcon: icon('restaurant', 'restaurant-outline') }} />
      <Tabs.Screen name="history" options={{ title: 'Progress', headerShown: false, tabBarIcon: icon('stats-chart', 'stats-chart-outline') }} />
      <Tabs.Screen name="coach" options={{ title: 'Coach', headerShown: false, tabBarIcon: icon('sparkles', 'sparkles-outline') }} />
      <Tabs.Screen name="goals" options={{ title: 'Goals', tabBarIcon: icon('trophy', 'trophy-outline') }} />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: icon('cloud', 'cloud-outline'),
          headerRight: () => (
            <Pressable onPress={() => router.push('/settings')} hitSlop={10} style={s.gear} accessibilityRole="button" accessibilityLabel="Settings">
              <Ionicons name="settings-outline" size={22} color={colors.ink} />
            </Pressable>
          ),
        }}
      />
    </Tabs>
  );
}

const s = themed(() =>
  StyleSheet.create({
    pill: { width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    pillOn: { backgroundColor: colors.accentSoft },
    gear: { marginRight: 16, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  }),
);
