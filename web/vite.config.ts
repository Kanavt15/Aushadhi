import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves the site under the repository name; CI sets BASE_PATH to match.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 700 }, // three.js, loaded after the page has painted
  test: { include: ['tests/unit/**/*.test.ts'] },
})
