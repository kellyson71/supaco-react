// Os arquivos de api/ importam "./x.js" como a Vercel espera; no teste, o arquivo de verdade é "./x.ts".
import { registerHooks } from 'node:module';

registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx); }
    catch (e) {
      if (/^\.{1,2}\//.test(spec) && spec.endsWith('.js')) return next(spec.slice(0, -3) + '.ts', ctx);
      throw e;
    }
  },
});
