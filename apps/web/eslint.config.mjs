import next from 'eslint-config-next'
import nextTypescript from 'eslint-config-next/typescript'

// Lint ratchet: the v0 prototype is being replaced PR by PR (see docs/plan.md).
// Each rewrite PR removes its paths from this list; it must be empty before release.
const legacyPrototype = ['app/**', 'components/**', 'hooks/**', 'lib/**', 'middleware.ts']

const config = [
  ...next,
  ...nextTypescript,
  { ignores: ['.next/**', 'next-env.d.ts', ...legacyPrototype] },
]

export default config
