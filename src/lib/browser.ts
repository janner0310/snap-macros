// What the web version needs to know about the browser it runs in. Everything is false or null in
// the phone app.
import { Platform } from 'react-native';

export const isWeb = Platform.OS === 'web';

const nav = isWeb ? (globalThis.navigator as Navigator & { standalone?: boolean }) : null;

/** Safari and every other browser on an iPhone or iPad (iPads say they are Macs, but have touch). */
export const isIosBrowser = !!nav && (/iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1));

/** Opened from its Home Screen icon. On iPhones that copy has its own storage, apart from Safari's. */
export const isInstalled = !!nav && (nav.standalone === true || !!globalThis.matchMedia?.('(display-mode: standalone)').matches);

// Read once at startup, because the router drops the part after "#", where sign-in links keep the login.
let launchUrl = isWeb ? globalThis.location.href : null;

/** The address the page was opened at, if it's an email or sign-in link to this path. Works once. */
export function takeSignInLink(path: string): string | null {
  const url = launchUrl;
  if (!url || !new URL(url).pathname.endsWith(path) || !/[?#&](access_token|code|error|error_description)=/.test(url)) return null;
  launchUrl = null;
  return url;
}
