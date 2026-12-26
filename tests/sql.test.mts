// Every INSERT in the app must give one value per column, and one parameter per "?".
// SQLite only reports a mismatch when the statement runs, which for sync means after signing in.
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const files = readdirSync(new URL('../src/', import.meta.url), { recursive: true })
  .map(String)
  .filter((f) => /\.tsx?$/.test(f));
let checked = 0;
for (const f of files) {
  const src = readFileSync(new URL('../src/' + f.replaceAll('\\', '/'), import.meta.url), 'utf8');
  const total = (src.match(/INSERT (OR \w+ )?INTO/g) ?? []).length;
  const found = [...src.matchAll(/INSERT (?:OR \w+ )?INTO (\w+) \(([^)]*)\)\s*VALUES \(([^)]*)\)/g)];
  assert.equal(found.length, total, `${f}: an INSERT this test can't read`);
  for (const m of found) {
    const [, table, cols, vals] = m;
    const line = src.slice(0, m.index).split('\n').length;
    assert.equal(vals.split(',').length, cols.split(',').length, `${f}:${line}: values and columns differ for ${table}`);
    // Parameters written as a plain list right after the statement, such as [e.id, e.date].
    const list = /^[^[]{0,20}\[([\w.,\s]*)\]/.exec(src.slice(m.index + m[0].length));
    if (list) {
      const n = list[1].split(',').filter((x) => x.trim()).length;
      assert.equal(n, vals.split('?').length - 1, `${f}:${line}: parameters and "?" differ for ${table}`);
    }
    checked++;
  }
}
assert.ok(checked > 10);
console.log(`ok: ${checked} INSERT statements match their columns`);
