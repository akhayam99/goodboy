import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cleanUrls } from './vite/cleanUrls';
import { docDates } from './vite/docDates';
import { sharedHead } from './vite/sharedHead';

const ROOT = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    cleanUrls({ root: ROOT }),
    sharedHead({ root: ROOT }),
    docDates({ root: ROOT }),
  ],
  server: {
    port: 1499,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(ROOT, 'index.html'),
        features: resolve(ROOT, 'features.html'),
        content: resolve(ROOT, 'content.html'),
      },
    },
  },
});
