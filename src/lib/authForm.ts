// Checks for the email sign-in form and friendlier wording for Supabase's auth errors. Pure.

export type AuthMode = 'in' | 'up' | 'forgot';
/** What the note under the form offers to do next. */
export type AuthAction = 'resend' | 'reset' | 'signin';

/** New passwords need 8+ characters; signing in still accepts older 6-character ones. */
export const NEW_PASSWORD_MIN = 8;
export const OLD_PASSWORD_MIN = 6;

export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/** A gentle strength hint for a new password, or null when the box is empty. */
export function passwordHint(pw: string): { label: string; good: boolean } | null {
  if (!pw) return null;
  if (pw.length < NEW_PASSWORD_MIN) return { label: `At least ${NEW_PASSWORD_MIN} characters`, good: false };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 12 || kinds >= 3) return { label: 'Strong password', good: true };
  return { label: 'Okay. Adding a number or symbol makes it stronger', good: true };
}

/** What's wrong with the form before sending it, or null when it's ready. */
export function checkAuth(mode: AuthMode, f: { email: string; password: string; confirm: string }): string | null {
  if (!f.email.trim()) return 'Enter your email.';
  if (!validEmail(f.email)) return "That email address doesn't look right.";
  if (mode === 'forgot') return null;
  if (!f.password) return 'Enter your password.';
  if (mode === 'in') return f.password.length < OLD_PASSWORD_MIN ? 'That password is too short.' : null;
  return checkNewPassword(f.password, f.confirm);
}

/** For creating an account or setting a new password. */
export function checkNewPassword(password: string, confirm: string): string | null {
  if (password.length < NEW_PASSWORD_MIN) return `Use at least ${NEW_PASSWORD_MIN} characters for your password.`;
  if (!confirm) return 'Type your password again to confirm it.';
  if (password !== confirm) return "The two passwords don't match.";
  return null;
}

/** Turn a Supabase error message into plain words, with what the user can do next. */
export function friendlyAuthError(message: string): { text: string; action?: AuthAction } {
  const m = message || '';
  if (/invalid login credentials/i.test(m)) return { text: 'Wrong email or password.', action: 'reset' };
  if (/email not confirmed/i.test(m)) return { text: 'Confirm your email first: tap the link we sent you (check spam too).', action: 'resend' };
  if (/already (been )?registered|already exists/i.test(m))
    return { text: 'There is already an account with this email. Sign in instead, or reset the password.', action: 'signin' };
  if (/rate limit|too many|security purposes/i.test(m)) return { text: 'Too many tries for now. Wait a few minutes, then try again.' };
  if (/expired|otp|invalid.*(link|token|code|flow)|code verifier/i.test(m))
    return { text: 'This link has expired or was opened on another phone. Ask for a new one on this phone.' };
  if (/different from the old|same password/i.test(m)) return { text: 'Choose a password different from your current one.' };
  if (/password should|weak password|password is too/i.test(m))
    return { text: `Choose a stronger password: at least ${NEW_PASSWORD_MIN} characters with letters and numbers.` };
  if (/invalid email|unable to validate email|email address .* invalid/i.test(m)) return { text: "That email address doesn't look right." };
  if (/network|fetch|failed to|timed? ?out/i.test(m)) return { text: "Couldn't reach the server. Check your connection and try again." };
  if (/signups? not allowed|signup is disabled/i.test(m)) return { text: 'New accounts are turned off right now. Try Continue with Google.' };
  return { text: m || 'Something went wrong. Please try again.' };
}

/** The name Apple shares on the first Sign in with Apple, cleaned up. */
export function appleName(n: { givenName?: string | null; familyName?: string | null } | null | undefined) {
  const given = (n?.givenName ?? '').trim();
  const family = (n?.familyName ?? '').trim();
  return { given, family, full: [given, family].filter(Boolean).join(' ') };
}
