import { readdirSync, readFileSync } from 'node:fs';
import { revealOffset, ROOM } from '@/lib/reveal';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// 420 px left above the keyboard, fields 48 px tall
const at = (top: number, offset = 0, height = 48, view = 420) => revealOffset({ top, height, view, offset });
ok(at(100) === null, 'a field near the top stays put');
const y = at(700)!;
ok(700 + 48 - y <= 420 - ROOM && 700 - y >= 0, 'a covered field moves above the keyboard with room under it');
ok(at(700, y) === null, 'no second scroll once it shows');
ok(at(758, y)! > y, 'the next field (confirm password) scrolls a little more');
ok(at(700, 0, 900)! === 692 && at(700, 0, 48, 90)! === 692, 'a tall field or tiny space shows from the top');

// Every screen with text fields must use the shared keyboard views
const files = [...readdirSync('src/app', { recursive: true })].map(String).filter((f) => f.endsWith('.tsx'));
let forms = 0;
for (const f of files) {
  const t = readFileSync(`src/app/${f}`, 'utf8');
  if (!/<TextInput|<PasswordInput|<AuthForm|<AboutYou/.test(t)) continue;
  forms++;
  ok(/<FormScroll|<KeyboardView/.test(t) && !/<KeyboardAvoidingView|automaticallyAdjustKeyboardInsets/.test(t), `${f} keeps fields above the keyboard`);
}
ok(forms >= 13, `found the form screens (${forms})`);
console.log(`${pass}/${pass + fail}`);
if (fail) process.exit(1);
