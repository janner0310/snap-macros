// The on-device model runtime is native only. In the web preview, recognition is
// unavailable and the Photo screen falls back to the cloud AI or saving for later.
import type { Guess } from '@/lib/guess';

export function warmUpRecognizer() {}

export async function recognizerAvailable() {
  return false;
}

export async function recognizeFood(_uri: string): Promise<Guess[] | null> {
  return null;
}
