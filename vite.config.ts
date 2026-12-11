import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const apiPort = loadEnv(mode, process.cwd(), '').PORT || '3001';
  return {
    root: 'web',
    plugins: [react(), tailwindcss()],
    build: { outDir: '../dist/web', emptyOutDir: true },
    server: { port: 5173, proxy: { '/api': `http://localhost:${apiPort}` } },
  };
});
