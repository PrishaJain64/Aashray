import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where the FastAPI backend runs while you use `npm run dev`.
const BACKEND = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],

  // Images stay in ./static/images and are served from the same URL
  // (/static/images/...) by FastAPI in production and by Vite in development.
  publicDir: false,

  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },

  server: {
    port: 5173,
    // The browser talks to Vite; Vite forwards API calls (and the login cookie)
    // to the backend, so there is no CORS or cookie trouble in development.
    proxy: {
      '/api': BACKEND,
      '/health': BACKEND,
    },
  },
});
