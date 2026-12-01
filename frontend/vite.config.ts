import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Linked workspace package ships TypeScript source; let Vite transpile it.
  optimizeDeps: { exclude: ['@bemeal/shared'] },
  build: { sourcemap: true },
  define: {
    global: 'globalThis',
  },
});
