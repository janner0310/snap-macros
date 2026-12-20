// The web preview can't keep photos between visits, so progress photos are phone-only.
export const photosSupported = false;
export async function keepProgressPhoto(_id: string, uri: string, _width: number) {
  return uri;
}
export function removeProgressPhoto(_uri: string) {}
