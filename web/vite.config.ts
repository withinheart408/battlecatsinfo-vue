import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// During local development images are not part of this repo. Point DEV_IMG_ORIGIN
// at a running copy of the legacy site (e.g. http://127.0.0.1:11080) if you want
// /img/... to resolve; otherwise placeholders/broken images are expected.
const devImgOrigin = process.env.DEV_IMG_ORIGIN

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5181,
    proxy: devImgOrigin
      ? {
          // Optimized URLs point at the versioned WebP set; in dev the legacy
          // site only serves the original PNGs, so map them back.
          '/img-opt': {
            target: devImgOrigin,
            changeOrigin: true,
            secure: false,
            rewrite: (p: string) =>
              p
                .replace(/^\/img-opt\/v\d+\//, '/img/')
                .replace(/@\d+\.webp$/, '.png')
                .replace(/\.webp$/, '.png'),
          },
          '/img': {
            target: devImgOrigin,
            changeOrigin: true,
            secure: false,
          },
        }
      : undefined,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})