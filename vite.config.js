import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // relative paths: the same build works on GitHub Pages (/portfolio-room/) and embedded in another site
  base: './',
  build: {
    target: 'es2022',
    assetsDir: 'static',   // built files; public/studio/assets is copied as-is
    assetsInlineLimit: 0,   // keep fonts as cacheable files
    rollupOptions: {
      input: {
        secondLife: fileURLToPath(new URL('./second-life/index.html', import.meta.url)),
        comma: fileURLToPath(new URL('./comma/index.html', import.meta.url)),
        research: fileURLToPath(new URL('./research/index.html', import.meta.url)),
        portfolio: fileURLToPath(new URL('./index.html', import.meta.url)),
        studio: fileURLToPath(new URL('./studio/index.html', import.meta.url)),
      },
      output: {
        // three.js in its own file: it rarely changes, so browsers keep it cached across updates of the studio
        manualChunks: id => (/node_modules[\/]three[\/]build[\/]/.test(id) ? 'three' : undefined),
      },
    },
  },
});
