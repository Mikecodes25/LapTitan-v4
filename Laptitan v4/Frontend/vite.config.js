import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config for Electron build
export default defineConfig({
  plugins: [react()],
  base: './',          // use relative paths so file:// works
  build: {
    outDir: 'dist',    // <-- IMPORTANT: match Electron's dist folder
  },
});
