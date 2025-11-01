// Explicit projections: the database grants users only some columns (reference answers, scenario embeddings
// and grading telemetry stay private), and `select('*')` on a partially granted table fails.
export const profileColumns =
  'id, display_name, focus, role_title, context, weekly_goal, onboarded_at, created_at, updated_at'

export const scenarioColumns =
  'id, slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, rubric_version, created_at'

export const attemptColumns =
  `id, scenario_id, created_at, mode, status, prompt, answer, speech, parent_attempt_id, scenario:scenarios(${scenarioColumns}), evaluation:evaluations(attempt_id, score, criteria, red_flags, follow_ups, summary, model, prompt_version, rubric_version, created_at)` as const

// From the attempt_history view: levels only (not each criterion's text), and first-try and
// previous-score facts computed over the whole chain, not the loaded page.
export const attemptListColumns =
  'id, scenario_id, parent_attempt_id, created_at, mode, status, score, levels, is_first, previous_score, scenario:scenarios(slug, title, kind, skill)' as const
