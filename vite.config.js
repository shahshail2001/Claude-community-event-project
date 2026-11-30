import { defineConfig } from 'vite';

// Static build: relative asset paths so dist/ works from any folder or static host
// (GitHub Pages sub-path, itch.io, Netlify…). Phaser alone is ~1.3 MB, so the default
// 500 kB chunk warning is raised.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
