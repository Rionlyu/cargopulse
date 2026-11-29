import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  plugins: [react(), ...(mode === 'offline' ? [viteSingleFile()] : [])],
  build: mode === 'offline'
    ? { outDir: 'dist-offline', assetsInlineLimit: 40_000_000, chunkSizeWarningLimit: 22000 }
    : { outDir: 'dist' },
}));