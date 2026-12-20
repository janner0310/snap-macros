import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { fromYmd } from '@/lib/dates';
import type { WeighIn } from '@/lib/plan';
import { colors, themed } from '@/theme';

const H = 140;
const PAD = 8;

/** Line chart of weigh-ins with an optional dashed goal line. */
export function WeightChart({ list, goalKg }: { list: WeighIn[]; goalKg?: number | null }) {
  const [w, setW] = useState(0);
  const ys = [...list.map((p) => p.kg), ...(goalKg ? [goalKg] : [])];
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (hi - lo < 2) {
    const mid = (hi + lo) / 2;
    lo = mid - 1;
    hi = mid + 1;
  }
  const t0 = fromYmd(list[0].date).getTime();
  const t1 = fromYmd(list[list.length - 1].date).getTime();
  const span = Math.max(1, t1 - t0);
  const x = (d: string) => (list.length === 1 ? w / 2 : PAD + ((fromYmd(d).getTime() - t0) / span) * (w - PAD * 2));
  const y = (kg: number) => PAD + (1 - (kg - lo) / (hi - lo)) * (H - PAD * 2);
  const fmt = (d: string) => fromYmd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <View>
      <View style={s.row}>
        <View style={{ flex: 1 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (
            <Svg width={w} height={H}>
              {goalKg ? (
                <Line x1={0} x2={w} y1={y(goalKg)} y2={y(goalKg)} stroke={colors.accent} strokeWidth={1.5} strokeDasharray="5 4" />
              ) : null}
              {list.length > 1 && (
                <Polyline
                  points={list.map((p) => `${x(p.date)},${y(p.kg)}`).join(' ')}
                  fill="none"
                  stroke={colors.protein}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {list.map((p, i) => (
                <Circle
                  key={p.date}
                  cx={x(p.date)}
                  cy={y(p.kg)}
                  r={i === list.length - 1 ? 5 : 3}
                  fill={i === list.length - 1 ? colors.protein : colors.white}
                  stroke={colors.protein}
                  strokeWidth={2}
                />
              ))}
            </Svg>
          )}
        </View>
        <View style={s.axis}>
          <Text style={s.axisText}>{hi.toFixed(1)}</Text>
          <Text style={s.axisText}>{lo.toFixed(1)}</Text>
        </View>
      </View>
      <View style={s.dates}>
        <Text style={s.axisText}>{fmt(list[0].date)}</Text>
        {list.length > 1 && <Text style={s.axisText}>{fmt(list[list.length - 1].date)}</Text>}
      </View>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: 6 },
    axis: { height: H, justifyContent: 'space-between', paddingVertical: PAD - 6 },
    axisText: { color: colors.mute, fontSize: 11, fontVariant: ['tabular-nums'] },
    dates: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, marginRight: 34 },
  }),
);
