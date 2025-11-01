type Groupable = { scenario_id: string; created_at: string }

/** Attempts grouped per scenario; groups ordered by their latest attempt, newest first. */
export function groupByScenario<T extends Groupable>(
  attempts: T[],
): { scenarioId: string; attempts: T[] }[] {
  const groups = new Map<string, T[]>()
  const newestFirst = [...attempts].sort((a, b) => b.created_at.localeCompare(a.created_at))
  for (const attempt of newestFirst) {
    const group = groups.get(attempt.scenario_id)
    if (group) group.push(attempt)
    else groups.set(attempt.scenario_id, [attempt])
  }
  return [...groups].map(([scenarioId, items]) => ({ scenarioId, attempts: items }))
}

export type HistoryCursor = { createdAt: string; id: string }

/** Splits one extra fetched row off a page; its presence means there are older attempts. */
export function pageOf<T extends { created_at: string; id: string }>(
  rows: T[],
  size: number,
): { items: T[]; next: HistoryCursor | null } {
  const items = rows.slice(0, size)
  const last = items.at(-1)
  return {
    items,
    next: rows.length > size && last ? { createdAt: last.created_at, id: last.id } : null,
  }
}

/** Appends an older page, skipping rows already shown (a new attempt can shift the page). */
export function appendPage<T extends { id: string }>(shown: T[], older: T[]): T[] {
  const seen = new Set(shown.map(({ id }) => id))
  return [...shown, ...older.filter(({ id }) => !seen.has(id))]
}
