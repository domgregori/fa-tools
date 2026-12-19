# fa-tools
A webapp for tools for aa fas

## Development

Run the app with `npm install`, then the scripts below.

- `npm run dev` - start the dev server.
- `npm run build` - build the app into `dist/`.
- `npm run preview` - serve the built app locally.
- `npm test` - run unit tests (Vitest).
- `npm run test:e2e` - run end-to-end tests (Playwright, Chromium).
- `npm run lint` - run ESLint.
- `npm run check` - run svelte-check and the TypeScript check.
- `npm run format` - format files with Prettier.
- `npm run generate-pwa-assets` - make every app icon in `public/` from `assets/app-icon.svg`, and the Android maskable icon from `assets/app-icon-maskable.svg` (a smaller window, because Android keeps only the middle 80% circle).

## Deploy

Push to `main` deploys the app to GitHub Pages through `.github/workflows/deploy.yml`.

One-time setup: open the repo Settings > Pages > Source and pick "GitHub Actions".
