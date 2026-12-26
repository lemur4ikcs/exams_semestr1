import path from 'node:path';
import calculus from './src/data/calculus.json';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function offlineAssets(): Plugin {
  return {
    name: 'exam-offline-assets',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      // Generated bundles are already content-addressed by Rollup. Include the
      // vendored renderer and WOFF2 fonts so a first offline visit keeps formulas.
      const fixed = ['manifest.webmanifest', 'icon.svg', 'katex/katex.min.css',
        'katex/katex.min.js', 'katex/contrib/auto-render.min.js',
        ...readdirSync('public/katex/fonts').filter(n => n.endsWith('.woff2')).sort()
          .map(n => 'katex/fonts/' + n)];
      const built = Object.keys(bundle).filter(n => n.startsWith('assets/') && /\.(?:js|css)$/.test(n)).sort();
      // Include the offline document as well: an HTML-only change needs a fresh
      // fallback even when all JS/CSS names are identical. Static dependencies
      // carry their own fingerprint so ordinary JS edits can reuse the fonts.
      const fixedHash = createHash('sha256');
      for (const name of fixed) fixedHash.update(name).update(readFileSync(path.join('public', name)));
      const vendor = fixedHash.digest('hex').slice(0, 16);
      const shell = createHash('sha256').update(built.join('\n')).update(readFileSync('index.html')).digest('hex').slice(0, 16);
      const source = readFileSync('public/sw.js', 'utf8')
        .replace('/* VITE_OFFLINE_RELEASE */ null', JSON.stringify(vendor + '-' + shell))
        .replace('/* VITE_OFFLINE_ASSETS */ []', JSON.stringify([...built, ...fixed]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// Progress sync needs every legacy ID even on the home screen. Derive the
// small index from the same source, leaving the full text in the lazy reader.
const idOnly = <T extends { id: string | number }>({ id }: T) => ({ id });
const progressIndex = {
  tickets: calculus.tickets.map(idOnly),
  cardItems: calculus.cardItems.map(idOnly),
  clozeItems: calculus.clozeItems.map(idOnly),
  proofItems: calculus.proofItems.map(idOnly),
};

export default defineConfig({
  define: { __CALCULUS_PROGRESS_INDEX__: JSON.stringify(progressIndex) },
  base: './',
  plugins: [react(), tailwindcss(), offlineAssets()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    // Keep ticket data cacheable across UI releases on GitHub Pages.
    rollupOptions: {
      output: {
        manualChunks(id) {
          const ticketData = id.match(/\/src\/data\/(physics|geometry|calculus)\.json$/);
          if (ticketData) return `tickets-${ticketData[1]}`;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react';
          if (/\/node_modules\/(motion|framer-motion)\//.test(id)) return 'vendor-motion';
          if (/\/node_modules\/@hugeicons\//.test(id)) return 'vendor-icons';
          if (/\/node_modules\/@supabase\//.test(id)) return 'vendor-supabase';
        },
      },
    },
  },
});
