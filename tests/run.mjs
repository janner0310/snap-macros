// Runs every tests/*.test.* file and reports a summary. Exits with 1 if any check fails.
// Usage: npm test   (needs Node 22.15 or newer for type stripping and module hooks)
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const alias = new URL('./alias.mjs', import.meta.url).href;
const files = readdirSync(dir).filter((f) => /\.test\.m?[jt]s$/.test(f)).sort();
let failed = 0;

for (const f of files) {
  const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', '--import', alias, dir + f], { encoding: 'utf8' });
  const lines = (r.stdout + r.stderr).split(/\r?\n/);
  const fails = lines.filter((l) => l.startsWith('FAIL'));
  const passes = lines.filter((l) => l.startsWith('PASS')).length;
  const summary = [...lines].reverse().map((l) => l.trim().match(/(\d+\/\d+)$/)?.[1]).find(Boolean);
  const ok = r.status === 0 && fails.length === 0;
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} ${f}  ${summary ?? `${passes} passed`}`);
  for (const l of fails) console.log(`    ${l}`);
  if (r.status !== 0 && !fails.length) console.log(lines.filter(Boolean).slice(-8).map((l) => `    ${l}`).join('\n'));
}

console.log(failed ? `\n${failed} of ${files.length} test files failed.` : `\nAll ${files.length} test files passed.`);
process.exit(failed ? 1 : 0);
