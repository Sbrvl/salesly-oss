import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { attemptColumns, attemptListColumns, profileColumns, scenarioColumns } from './columns'

const migrations = join(import.meta.dirname, '../../../../supabase/migrations')
const sql = readdirSync(migrations)
  .map((name) => readFileSync(join(migrations, name), 'utf8'))
  .join('\n')

/** Columns `authenticated` may select, per table; `null` means the whole table is granted. */
function grantedColumns(table: string): Set<string> | null {
  const pattern = new RegExp(
    `grant select(?:\\s*\\(([^)]*)\\))?\\s+on public\\.${table}\\s+to authenticated`,
    'g',
  )
  const grants = [...sql.matchAll(pattern)]
  if (grants.length === 0) throw new Error(`no select grant on ${table}`)
  if (grants.some((grant) => grant[1] === undefined)) return null
  return new Set(grants.flatMap((grant) => grant[1]!.split(',').map((column) => column.trim())))
}

/** Splits a PostgREST projection into table -> columns, following `alias:table(...)` embeds. */
function projection(table: string, select: string): [string, string[]][] {
  const columns: string[] = []
  const nested: [string, string[]][] = []
  let rest = select
  for (const embed of select.matchAll(/\w+:(\w+)\(([^)]*)\)/g)) {
    nested.push(...projection(embed[1]!, embed[2]!))
    rest = rest.replace(embed[0], '')
  }
  for (const column of rest.split(',')) if (column.trim()) columns.push(column.trim())
  return [[table, columns], ...nested]
}

describe('select projections', () => {
  it.each([
    ['profiles', profileColumns],
    ['scenarios', scenarioColumns],
    ['attempts', attemptColumns],
    ['attempt_history', attemptListColumns],
  ])('%s only names columns granted to users', (table, select) => {
    expect(select).not.toContain('*')
    for (const [name, columns] of projection(table, select)) {
      const granted = grantedColumns(name)
      if (granted) expect(columns.filter((column) => !granted.has(column))).toEqual([])
    }
  })

  it('keeps reference answers, scenario embeddings and grading telemetry out', () => {
    for (const secret of ['reference_answer', 'embedding', 'trace_id', 'cost_usd', 'latency_ms']) {
      expect(scenarioColumns + attemptColumns).not.toContain(secret)
    }
  })
})
