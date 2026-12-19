import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

type Props = {
  size: number;
  stroke: number;
  /** 0..1 of the goal. Above 1, a second lap is drawn in overColor. */
  progress: number;
  color: string;
  track: string;
  overColor?: string;
  children?: ReactNode;
};

/** Circular progress ring, drawn clockwise from the top. It glides to a new value. */
export function Ring({ size, stroke, progress, color, track, overColor = color, children }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const target = Math.max(0, Math.min(2, progress));
  const [anim] = useState(() => new Animated.Value(0));
  const [p, setP] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value }) => setP(value));
    Animated.timing(anim, { toValue: target, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [anim, target]);

  const first = Math.min(1, p);
  const over = Math.min(1, Math.max(0, p - 1));
  const arc = (frac: number, col: string) =>
    frac > 0.001 ? (
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={col}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    ) : null;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {arc(first, color)}
        {arc(over, overColor)}
      </Svg>
      {children}
    </View>
  );
}
