import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

// The commit of the TalktoFit package is part of the address of its files, so an update never
// mixes with files that a phone has kept from the version before.
const models = `models-${pkg.dependencies['talktofit-3d-exercises'].slice(-40, -32)}`

export default defineConfig({
  // Relative addresses, so that the build works at /workout/ on GitHub Pages and anywhere else.
  base: './',
  define: { __MODELS__: JSON.stringify(models) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  optimizeDeps: { exclude: ['talktofit-3d-exercises'], include: ['three', 'three/addons/controls/OrbitControls.js'] },
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        { src: 'node_modules/talktofit-3d-exercises/data/**/*', dest: models, rename: { stripBase: 3 } },
        { src: 'node_modules/talktofit-3d-exercises/LICENSE', dest: models, rename: { stripBase: 2 } },
      ],
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-180.png'],
      manifest: {
        name: 'Workouts',
        short_name: 'Workouts',
        description: 'Workout player with 3D exercise models',
        display: 'standalone',
        background_color: '#161618',
        theme_color: '#161618',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globIgnores: ['models-*/**'],
        // Models are kept after the first look, so a workout done once also works offline.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(models-\w+|thumbs)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'models', expiration: { maxEntries: 900, purgeOnQuotaError: true } },
          },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
