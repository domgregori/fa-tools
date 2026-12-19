import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: '/fa-tools/',
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // globPatterns below already precaches the icons.
      includeManifestIcons: false,
      manifest: {
        id: '/fa-tools/',
        name: 'FA Tools',
        short_name: 'FA Tools',
        description: 'Offline tools for flight attendants',
        start_url: '/fa-tools/',
        scope: '/fa-tools/',
        display: 'standalone',
        orientation: 'portrait',
        // Light ground of the home screen (DESIGN.md); index.html sets the dark theme color.
        theme_color: '#eef1f6',
        background_color: '#eef1f6',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
