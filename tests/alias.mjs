// Lets plain Node run the app's TypeScript modules in tests: resolves "@/..." to src/
// and adds the .ts extension the app's imports leave out.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const pick = (base) => pathToFileURL(existsSync(base + '.ts') ? base + '.ts' : base + '/index.ts').href;

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('@/')) return next(pick(SRC + spec.slice(2)), ctx);
    if (spec.startsWith('./') && !/\.\w+$/.test(spec) && ctx.parentURL?.includes('/src/')) return next(spec + '.ts', ctx);
    return next(spec, ctx);
  },
});
