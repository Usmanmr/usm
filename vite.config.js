import { defineConfig } from 'vite';

// Relative base so the build can be dropped into any folder (e.g. xuMax.site/portfolio).
export default defineConfig({
  base: './',
  server: { port: 5183, strictPort: false },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
