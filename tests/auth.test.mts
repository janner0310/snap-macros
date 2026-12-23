// Email sign-in form checks and friendlier wording for Supabase auth errors.
import { appleName, checkAuth, checkNewPassword, friendlyAuthError, passwordHint, validEmail } from '@/lib/authForm';
import { loginUnconfirmed } from '@/lib/syncMap';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

ok(validEmail('ana@gmail.com') && validEmail(' ana.cruz+fit@mail.co.ph ') && !validEmail('ana@gmial') && !validEmail('ana gmail.com') && !validEmail('@x.com'), 'email format');

const f = (email: string, password = '', confirm = '') => ({ email, password, confirm });
ok(checkAuth('in', f('')) === 'Enter your email.' && checkAuth('in', f('ana@x')) === "That email address doesn't look right.", 'email required and checked');
ok(checkAuth('forgot', f('ana@gmail.com')) === null, 'forgot needs only email');
ok(checkAuth('in', f('ana@gmail.com')) === 'Enter your password.' && checkAuth('in', f('ana@gmail.com', '12345')) === 'That password is too short.', 'sign in password');
ok(checkAuth('in', f('ana@gmail.com', '123456')) === null, 'old 6-character passwords still sign in');
ok(checkAuth('up', f('ana@gmail.com', '1234567', '1234567'))!.includes('at least 8'), 'new password min 8');
ok(checkAuth('up', f('ana@gmail.com', 'kain-na-123', '')) === 'Type your password again to confirm it.', 'confirm required');
ok(checkAuth('up', f('ana@gmail.com', 'kain-na-123', 'kain-na-124')) === "The two passwords don't match.", 'confirm must match');
ok(checkAuth('up', f('ana@gmail.com', 'kain-na-123', 'kain-na-123')) === null && checkNewPassword('abcdefgh', 'abcdefgh') === null, 'ready');

ok(passwordHint('') === null && passwordHint('abc')!.good === false, 'hint short');
ok(passwordHint('abcdefgh')!.label.startsWith('Okay') && passwordHint('Abcdefg1')!.label === 'Strong password' && passwordHint('abcdefghijkl')!.good, 'hint strength');

ok(friendlyAuthError('Invalid login credentials').action === 'reset', 'wrong password -> reset');
ok(friendlyAuthError('Email not confirmed').action === 'resend', 'not confirmed -> resend');
ok(friendlyAuthError('User already registered').action === 'signin', 'already registered -> sign in');
ok(friendlyAuthError('email rate limit exceeded').text.startsWith('Too many'), 'rate limit');
ok(friendlyAuthError('For security purposes, you can only request this after 52 seconds.').text.startsWith('Too many'), 'security wait');
ok(friendlyAuthError('Email link is invalid or has expired').text.includes('expired'), 'expired link');
ok(friendlyAuthError('invalid flow state, no valid flow state found').text.includes('another phone'), 'pkce flow on another device');
ok(friendlyAuthError('New password should be different from the old password.').text.includes('different'), 'same password');
ok(friendlyAuthError('Password should be at least 6 characters.').text.includes('stronger'), 'weak password');
ok(friendlyAuthError('network').text.includes('connection') && friendlyAuthError('TypeError: Failed to fetch').text.includes('connection'), 'network');
ok(friendlyAuthError('Something odd').text === 'Something odd' && friendlyAuthError('').text.startsWith('Something went wrong'), 'fallback');

ok(appleName({ givenName: ' Ana ', familyName: 'Cruz' }).full === 'Ana Cruz' && appleName({ givenName: 'Ana', familyName: null }).full === 'Ana', 'Apple name joined and trimmed');
ok(appleName(null).full === '' && appleName({ givenName: '', familyName: '  ' }).full === '', 'no name from Apple');
ok(loginUnconfirmed({ name: 'AuthRetryableFetchError', message: '{}' }) && loginUnconfirmed({ message: 'Network request failed' }), 'no connection to renew the login: still signed in');
ok(!loginUnconfirmed(null) && !loginUnconfirmed({ name: 'AuthApiError', message: 'Invalid Refresh Token: Refresh Token Not Found' }), 'no login, or a revoked one: signed out');
console.log(`${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
