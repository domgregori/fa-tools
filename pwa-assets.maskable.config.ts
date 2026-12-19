import { defineConfig, type Preset } from '@vite-pwa/assets-generator/config'

// Second pass of `npm run generate-pwa-assets`: only the maskable icon, from its own source.
// Android keeps only the middle 80% circle of a maskable icon, so that source has a smaller
// window with graphite around it. The first pass (pwa-assets.config.ts) makes all other icons.
const preset: Preset = {
  transparent: { sizes: [], favicons: [] },
  maskable: {
    sizes: [512],
    padding: 0,
    resizeOptions: { background: '#1a1d24' },
  },
  apple: { sizes: [] },
}

export default defineConfig({
  preset,
  images: ['assets/app-icon-maskable.svg'],
})
