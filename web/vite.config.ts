import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { plantPages } from './plantPages.ts'

export default defineConfig({
  // GitHub Pages serves the site under the repository name; CI sets BASE_PATH to match.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), plantPages()],
  build: {
    chunkSizeWarningLimit: 700, // three.js, loaded after the page has painted
    rollupOptions: { input: { garden: 'index.html', evals: 'evals/index.html', plants: 'plants/index.html', sources: 'sources/index.html' } },
  },
  server: { fs: { allow: ['..'] } }, // the pages read results from ../evals and counts from ../data
  test: { include: ['tests/unit/**/*.test.ts'] },
})
