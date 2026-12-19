import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { colors } from '@/theme';

type IconProps = ComponentProps<typeof Ionicons>;
const icon = (name: IconProps['name']) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
  };

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.red,
        tabBarInactiveTintColor: colors.mute,
        headerStyle: { backgroundColor: colors.red },
        headerTintColor: colors.white,
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', headerShown: false, tabBarIcon: icon('restaurant') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="goals" options={{ title: 'Goals', tabBarIcon: icon('trophy') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('cloud') }} />
    </Tabs>
  );
}
