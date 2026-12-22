import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'local-only',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(
          '<head>',
          `<head>
 <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'">`,
        )
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'pdf', test: /node_modules[\\/](@pdf-lib|pdf-lib)[\\/]/ },
            { name: 'archive', test: /node_modules[\\/](jszip|pako)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    pool: 'threads',
    testTimeout: 30000,
    include: ['tests/**/*.test.ts'],
  },
})
