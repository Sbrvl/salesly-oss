import next from 'eslint-config-next'
import nextTypescript from 'eslint-config-next/typescript'

const config = [
  ...next,
  ...nextTypescript,
  {
    ignores: [
      '.next/**',
      'next-env.d.ts',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
]

export default config
