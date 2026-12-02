import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development:
//   /api/*  -> Express REST API   (JSON / XML, SSE)
//   /soap/* -> SOAP service       (lets the "Web Services Lab" page send raw SOAP XML from the browser)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/soap': 'http://localhost:8001',
    },
  },
});
