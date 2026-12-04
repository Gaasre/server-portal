import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

const api = process.env.API_URL ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [solid()],
  // ui-sdk's components must share one copy of its core with the app.
  optimizeDeps: { exclude: ['@ui-sdk/core'] },
  server: {
    proxy: { '/rpc': api, '/api': api },
  },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.{ts,tsx}'],
    // ui-sdk ships JSX: built with the app, it gets the browser build of Solid, as in the app.
    server: { deps: { inline: ['@ui-sdk/solid'] } },
  },
});
