import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {offlineBuild} from './scripts/offline-build.mjs';
import pkg from './package.json' with {type: 'json'};

export default defineConfig(() => {
  return {
    base: './',
    define: {__APP_VERSION__: JSON.stringify(pkg.version)},
    build: {rollupOptions: {input: {index: path.resolve(__dirname, 'index.html'), quiet: path.resolve(__dirname, 'quiet.html')}}},
    plugins: [react(), tailwindcss(), offlineBuild()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
