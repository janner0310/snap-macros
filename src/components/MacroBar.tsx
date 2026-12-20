import { StyleSheet, Text, View } from 'react-native';
import { colors, themed } from '@/theme';

type Props = { label: string; value: number; goal: number; color?: string; onDark?: boolean };

export function MacroBar({ label, value, goal, color = colors.white, onDark = true }: Props) {
  const pct = Math.min(100, goal > 0 ? (value / goal) * 100 : 0);
  const text = onDark ? colors.white : colors.ink;
  return (
    <View style={s.row}>
      <Text style={[s.label, { color: text }]}>{label}</Text>
      <View style={[s.track, { backgroundColor: onDark ? 'rgba(0,0,0,0.22)' : colors.line }]}>
        <View style={[s.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={[s.value, { color: text }]}>
        {Math.round(value)} / {Math.round(goal)} g
      </Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
    label: { width: 60, fontSize: 14, fontWeight: '600' },
    track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 5 },
    value: { minWidth: 92, textAlign: 'right', fontSize: 13, fontVariant: ['tabular-nums'] },
  }),
);
