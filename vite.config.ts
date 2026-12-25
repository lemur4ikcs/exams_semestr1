import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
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
        },
      },
    },
  },
});
