import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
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
