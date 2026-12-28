import { fileURLToPath, URL } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  define: { 'import.meta.env.APP_VERSION': JSON.stringify(pkg.version) },
  build: {
    rolldownOptions: { output: { comments: { legal: true } } },
  },
  plugins: [
    svelte(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      injectManifest: {
        globPatterns: [
          '**/*.{js,css,html,wasm,woff2,png,svg,webmanifest,json}',
          'licenses/cat-cursor-pet-MIT.txt',
          'third-party/cat-desktop-pet-LICENSE.txt',
        ],
      },
      manifest: {
        name: 'Cubision',
        short_name: 'Cubision',
        description: 'Cubision · Offline 3×3 speedcubing timer',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#090b10',
        background_color: '#090b10',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    include: [
      'zod',
      'papaparse',
      'echarts/core',
      'echarts/charts',
      'echarts/components',
      'echarts/renderers',
    ],
    exclude: ['cubing'],
  },
  worker: { format: 'es' },
  resolve: {
    alias: { $lib: fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts'] },
});
