import { readFileSync } from 'node:fs';
// googleAuth.ts imports native modules, so the pure readParams function is pulled out of its source.
const src = readFileSync(new URL('../src/lib/googleAuth.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n'); // Windows checkouts use CRLF
const m = src.match(/export function readParams[\s\S]*?\n}\n/)[0].replace('export ', '').replace(/: string\)/g, ')').replace(/\): Map<string, string>/, ')').replace(/new Map<string, string>\(\)/, 'new Map()');
const readParams = new Function(m + 'return readParams;')();
const cases = [
  ['snapmacros://auth-callback?code=abc-123', 'code', 'abc-123'],
  ['snapmacros://auth-callback#access_token=AT&refresh_token=RT&type=bearer', 'refresh_token', 'RT'],
  ['snapmacros://auth-callback?error=access_denied&error_description=User+denied+access', 'error_description', 'User denied access'],
  ['http://localhost:8081/auth-callback?code=x%2Fy#z=1', 'code', 'x/y'],
  ['snapmacros://auth-callback', 'code', undefined],
];
let pass = 0;
for (const [u, k, want] of cases) { const got = readParams(u).get(k); const ok = got === want; pass += ok; console.log(ok ? 'PASS' : 'FAIL', u, k, got); }
console.log(`${pass}/${cases.length}`);
