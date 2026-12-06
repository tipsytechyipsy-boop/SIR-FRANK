import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 }, // the 3D scene is lazy-loaded
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
