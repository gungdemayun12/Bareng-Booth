import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

/**
 * Tes integrasi yang berjalan di runtime Workers (workerd) memakai binding asli
 * dari `wrangler.jsonc` (D1, R2, Durable Objects, ASSETS).
 * Jalankan lewat root: `pnpm test:integration` (build web dulu agar folder ASSETS ada).
 */
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
    }),
  ],
  test: {
    include: ['src/**/*.integration.test.ts'],
  },
})
