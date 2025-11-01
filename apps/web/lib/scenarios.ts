/** The moments of a tech sales call, in the order they happen on one. */
export const callStages = [
  'opener',
  'gatekeeper',
  'discovery',
  'technical',
  'objection',
  'pricing',
  'procurement',
  'closing',
] as const
export type CallStage = (typeof callStages)[number]

export const callStageLabels: Record<CallStage, string> = {
  opener: 'Opener',
  gatekeeper: 'Gatekeeper',
  discovery: 'Discovery',
  technical: 'Technical',
  objection: 'Objection',
  pricing: 'Pricing',
  procurement: 'Procurement',
  closing: 'Closing',
}

export const callStageDetails: Record<CallStage, string> = {
  opener: 'The first 30 seconds of a cold call',
  gatekeeper: 'Getting past the wrong person',
  discovery: 'Pain, current stack and who decides',
  technical: 'Security, integration, accuracy, latency',
  objection: '“We built it in-house”, “send me an email”',
  pricing: 'Too expensive, usage fears, discounts',
  procurement: 'Security review, DPA, SOC 2, residency',
  closing: 'Locking the next step',
}

/** What the buyer is being sold. */
export const productAreas = ['saas', 'ai', 'data', 'security', 'devtools', 'cloud'] as const
export type ProductArea = (typeof productAreas)[number]

export const productAreaLabels: Record<ProductArea, string> = {
  saas: 'SaaS',
  ai: 'AI',
  data: 'Data',
  security: 'Security',
  devtools: 'Developer tools',
  cloud: 'Cloud',
}

export const productAreaDetails: Record<ProductArea, string> = {
  saas: 'CRM, HR, finance, vertical apps',
  ai: 'Models, AI APIs, copilots, agents',
  data: 'Datasets, warehouses, pipelines, enrichment',
  security: 'Cybersecurity, identity, compliance',
  devtools: 'Developer platforms, observability, CI',
  cloud: 'Infrastructure, hosting, networking, GPUs',
}

export const difficultyLabels: Record<number, string> = {
  1: 'Foundational',
  2: 'Intermediate',
  3: 'Advanced',
}

export const RETIRED_LABEL = 'Retired scenario'

/** A scenario's stage label; retired scenarios (from the earlier library) say so instead. */
export function stageLabelOf(scenario: { call_stage: string | null; archived_at: string | null }) {
  const stage = scenario.call_stage as CallStage | null
  return scenario.archived_at || !stage || !(stage in callStageLabels)
    ? RETIRED_LABEL
    : callStageLabels[stage]
}

/** Scenarios grouped by call stage in call order, empty stages left out. */
export function groupByCallStage<T extends { call_stage: string | null }>(
  scenarios: T[],
): { stage: CallStage; items: T[] }[] {
  return callStages
    .map((stage) => ({ stage, items: scenarios.filter((s) => s.call_stage === stage) }))
    .filter(({ items }) => items.length > 0)
}
