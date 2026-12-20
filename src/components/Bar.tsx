import { useEffect, useState } from 'react';
import { Animated, Easing, View, type ViewStyle } from 'react-native';

/** A thin progress bar that slides to its value. pct is 0..100. */
export function Bar({ pct, color, track, height = 6, style }: { pct: number; color: string; track: string; height?: number; style?: ViewStyle }) {
  const [anim] = useState(() => new Animated.Value(0));
  const target = Math.max(0, Math.min(100, pct));
  useEffect(() => {
    Animated.timing(anim, { toValue: target, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [anim, target]);
  const width = anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }, style]}>
      <Animated.View style={{ height: '100%', width, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}
