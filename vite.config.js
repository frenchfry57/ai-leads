import { defineConfig } from 'vite';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = __dirname;

export default defineConfig({
  root: resolve(projectRoot, 'src'),
  base: './',
  build: {
    outDir: resolve(projectRoot, 'src-tauri/gen'),
    emptyOutDir: true,
  },
  server: {
    port: 1420,
    strictPort: true,
    cors: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
