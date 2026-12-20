// About the person: what to call them, their units and what keeps them going.
// Stored apart from the body profile so it exists even without a diet plan.
import type { Units } from '@/lib/units';

export type Why = 'health' | 'look' | 'event' | 'strength' | 'sport';
export type Me = { name: string; units: Units; why?: Why; whyNote?: string };

export const DEFAULT_ME: Me = { name: '', units: 'metric' };

export const WHYS: { key: Why; label: string; emoji: string }[] = [
  { key: 'health', label: 'Feel healthier and more energetic', emoji: '🌿' },
  { key: 'look', label: 'Look good and feel confident', emoji: '✨' },
  { key: 'event', label: 'A big event coming up', emoji: '📅' },
  { key: 'strength', label: 'Get stronger in the gym', emoji: '🏋️' },
  { key: 'sport', label: 'Play my sport better', emoji: '🏀' },
];

/** Short phrase for messages, e.g. "your wedding" or "getting stronger". */
export function whyPhrase(me: Pick<Me, 'why' | 'whyNote'>) {
  switch (me.why) {
    case 'health':
      return 'feeling healthier';
    case 'look':
      return 'feeling confident';
    case 'event':
      return me.whyNote ? me.whyNote : 'your big event';
    case 'strength':
      return 'getting stronger';
    case 'sport':
      return 'your game';
    default:
      return null;
  }
}

/** First name only, tidied. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0]?.slice(0, 20) ?? '';

export function cleanMe(raw: unknown): Me {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const why = WHYS.some((w) => w.key === o.why) ? (o.why as Why) : undefined;
  return {
    name: typeof o.name === 'string' ? o.name.trim().slice(0, 40) : '',
    units: o.units === 'imperial' ? 'imperial' : 'metric',
    ...(why ? { why } : {}),
    ...(why === 'event' && typeof o.whyNote === 'string' && o.whyNote.trim() ? { whyNote: o.whyNote.trim().slice(0, 40) } : {}),
  };
}
