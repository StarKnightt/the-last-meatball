import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

// One self-contained page: three.js, shaders and workers are all inlined, so it runs from disk and from Pages.
export default defineConfig({
  root: path.join(root, 'src'),
  base: './',
  plugins: [viteSingleFile(), {
    // the first picture must not wait for ten megabytes of program: the script goes to the very end of the page
    name: 'picture-first', enforce: 'post',
    generateBundle: { order: 'post', handler(_, bundle) { for (const f of Object.values(bundle)) if (f.fileName.endsWith('.html')) { let s = String(f.source), a = s.indexOf('<script type="module"'), b = s.indexOf('</script>', a) + 9; if (a < 0 || a > s.indexOf('<body')) continue; const js = s.slice(a, b); s = s.slice(0, a) + s.slice(b); const e = s.lastIndexOf('</body>'); f.source = s.slice(0, e) + js + '\n' + s.slice(e); } } },
  }],
  // classic workers, so the page also runs when opened straight from disk
  worker: { format: 'iife' },
  build: {
    target: 'esnext',
    outDir: path.join(root, 'dist'),
    emptyOutDir: true,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 8000,
    modulePreload: false,
  },
});
