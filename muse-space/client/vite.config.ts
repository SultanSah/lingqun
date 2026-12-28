import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const clientRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: clientRoot,
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: path.resolve(clientRoot, 'dist'),
    emptyOutDir: true,
  },
});
