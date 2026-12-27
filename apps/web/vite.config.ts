import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost', // never reachable from the network
    port: 5173, // the only address the API accepts (CORS_ORIGIN)
    strictPort: true,
  },
  test: {
    env: { VITE_API_BASE_URL: 'http://localhost:4000/api/v1' },
  },
});
