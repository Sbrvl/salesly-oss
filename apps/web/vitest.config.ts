import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  // Components under test import through the same "@/" alias as the app (tsconfig paths).
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    exclude: [...configDefaults.exclude, 'e2e/**'],
    coverage: {
      provider: 'v8',
      // The logic layer. Components, server actions and data loaders are covered end to end.
      include: ['lib/**/*.ts', 'hooks/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        'lib/database.types.ts',
        'lib/actions/**',
        'lib/data/**',
        'lib/supabase/**',
      ],
      reporter: ['text-summary', 'json-summary', 'html'],
    },
  },
})
