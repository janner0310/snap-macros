// Metric or imperial display. Everything is stored in kg and cm; only what people see and type changes.
export type Units = 'metric' | 'imperial';

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

const r1 = (x: number) => Math.round(x * 10) / 10;

export const toLb = (kg: number) => kg / KG_PER_LB;
export const fromLb = (lb: number) => lb * KG_PER_LB;

/** Weight in the person's unit, e.g. 72.5 kg -> 159.8 (imperial). */
export const weightIn = (kg: number, u: Units) => r1(u === 'imperial' ? toLb(kg) : kg);
/** A typed weight back to kg. */
export const weightFrom = (v: number, u: Units) => (u === 'imperial' ? fromLb(v) : v);
export const weightUnit = (u: Units) => (u === 'imperial' ? 'lb' : 'kg');
/** "72.5 kg" or "159.8 lb". */
export const showWeight = (kg: number, u: Units) => `${weightIn(kg, u)} ${weightUnit(u)}`;
/** "0.25 kg/week" or "0.6 lb/week". */
export const showPace = (kgPerWeek: number, u: Units) =>
  `${u === 'imperial' ? weightIn(kgPerWeek, u) : Math.round(kgPerWeek * 100) / 100} ${weightUnit(u)}/week`;

export function cmToFtIn(cm: number) {
  let inches = Math.round(cm / CM_PER_IN);
  const ft = Math.floor(inches / 12);
  inches -= ft * 12;
  return { ft, in: inches };
}
export const ftInToCm = (ft: number, inches: number) => (ft * 12 + inches) * CM_PER_IN;
/** "175 cm" or "5 ft 9 in". */
export function showHeight(cm: number, u: Units) {
  if (u === 'metric') return `${Math.round(cm)} cm`;
  const h = cmToFtIn(cm);
  return `${h.ft} ft ${h.in} in`;
}
