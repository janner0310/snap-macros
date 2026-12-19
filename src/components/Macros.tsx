import { Text, type TextStyle } from 'react-native';
import { r0 } from '@/lib/dates';
import { colors } from '@/theme';

type Props = { protein: number; carbs: number; fat: number; prefix?: string; style?: TextStyle; digits?: 0 | 1 };

/** "P 25 · C 3 · F 18" with each letter in its macro's color. */
export function Macros({ protein, carbs, fat, prefix, style, digits = 0 }: Props) {
  const f = (x: number) => (digits ? String(Math.round(x * 10) / 10) : String(r0(x)));
  return (
    <Text style={style}>
      {prefix ? `${prefix} · ` : ''}
      <Text style={{ color: colors.protein, fontWeight: '700' }}>P</Text> {f(protein)}
      {'  '}
      <Text style={{ color: colors.carbs, fontWeight: '700' }}>C</Text> {f(carbs)}
      {'  '}
      <Text style={{ color: colors.fat, fontWeight: '700' }}>F</Text> {f(fat)}
    </Text>
  );
}

/** "Fiber 2 g · Sugar 1 g · Sodium 650 mg", skipping unknown values. Empty string if none known. */
export function extrasText(x: { fiber?: number | null; sugar?: number | null; sodium?: number | null }) {
  const parts: string[] = [];
  if (x.fiber != null) parts.push(`Fiber ${Math.round(x.fiber * 10) / 10} g`);
  if (x.sugar != null) parts.push(`Sugar ${Math.round(x.sugar * 10) / 10} g`);
  if (x.sodium != null) parts.push(`Sodium ${Math.round(x.sodium).toLocaleString()} mg`);
  return parts.join(' · ');
}
