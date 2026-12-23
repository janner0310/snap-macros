/** Room kept under the field being typed in, so its hint or the next field shows too. */
export const ROOM = 72;

/**
 * How far down to scroll so a focused field shows above the keyboard, or null when it already does.
 * `top` and `height` are the field's place in the page; `view` is the height left above the keyboard.
 */
export function revealOffset(f: { top: number; height: number; view: number; offset: number }): number | null {
  // A tall field (or a tiny space) shows from its top instead of its end.
  const want = Math.min(f.top + f.height + ROOM - f.view, f.top - 8);
  return want > f.offset + 1 ? want : null;
}
