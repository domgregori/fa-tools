import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'

// The app version lives in one place: the VERSION file. The build stops if it is not
// x.y.z or if package.json says something else.
const version = readFileSync('VERSION', 'utf8').trim()
const pkgVersion = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
if (!/^\d+\.\d+\.\d+$/.test(version) || version !== pkgVersion) {
  throw new Error(`VERSION (${version}) must be x.y.z and match package.json (${pkgVersion})`)
}

// The contacts the app shows. The e2e build (--mode e2e) uses fixed sample contacts, so a change
// to the real list cannot break the tests.
const contactsCsv = (mode: string) =>
  fileURLToPath(
    new URL(
      mode === 'e2e' ? './tests/data/contacts.csv' : './content/contacts/contacts.csv',
      import.meta.url,
    ),
  )

// Where the tools get newer content files (src/lib/remote.ts): the main branch on GitHub.
// The links the app shows. The e2e build uses fixed sample links, so a change to the real list
// does not break a test.
const linksCsv = (mode: string) =>
  fileURLToPath(
    new URL(
      mode === 'e2e' ? './tests/data/links.csv' : './content/links/links.csv',
      import.meta.url,
    ),
  )

// The e2e build uses an address that the tests answer. In dev and unit tests: no download, so
// the local files show.
const contentUrl = (mode: string) =>
  mode === 'production'
    ? 'https://raw.githubusercontent.com/domgregori/fa-tools/main/'
    : mode === 'e2e'
      ? 'https://content.test/'
      : ''

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: '/fa-tools/',
  resolve: {
    alias: [
      { find: /^contacts-csv(?=\?|$)/, replacement: contactsCsv(mode) },
      { find: /^links-csv(?=\?|$)/, replacement: linksCsv(mode) },
    ],
  },
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    __APP_VERSION__: JSON.stringify(version),
    __CONTENT_URL__: JSON.stringify(contentUrl(mode)),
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
          // Flat, one color (assets/app-icon-monochrome.svg), for themed icons.
          {
            src: 'monochrome-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'monochrome',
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
}))
