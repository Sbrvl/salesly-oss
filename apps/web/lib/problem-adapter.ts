import type { DatabaseProblem } from "./types"

export const criteriaMapping = {
  weight_customer_satisfaction: "Customer Satisfaction",
  weight_customer_retention: "Customer Retention",
  weight_customer_loyalty: "Customer Loyalty",
  weight_complaint_prevention: "Complaint Prevention",
  weight_information_accuracy: "Information Accuracy",
  weight_friendliness_tone: "Friendliness & Tone",
  weight_customer_involvement: "Customer Involvement",
  weight_meeting_needs: "Meeting Customer Needs",
  weight_punctuality: "Punctuality",
  weight_professional_attitude: "Professional Attitude",
  weight_attention_detail: "Attention to Detail",
  weight_adaptability: "Adaptability",
  weight_cooperation: "Cooperation",
  weight_reliability: "Reliability",
  weight_presentation_clarity: "Presentation Clarity",
} as const

export type CriteriaKey = keyof typeof criteriaMapping

const criteriaKeys = Object.keys(criteriaMapping) as CriteriaKey[]

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export const parseWeightProfile = (weightProfile: unknown): Record<string, number> | null => {
  if (!weightProfile) {
    return null
  }
  if (typeof weightProfile === "object" && !Array.isArray(weightProfile)) {
    return weightProfile as Record<string, number>
  }
  if (typeof weightProfile === "string") {
    try {
      const parsed = JSON.parse(weightProfile)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, number>
      }
    } catch {
      return null
    }
  }
  return null
}

export const buildCriteria = (problem: DatabaseProblem) => {
  const parsedProfile = parseWeightProfile(problem.weight_profile)
  const profileWeights = parsedProfile
    ? criteriaKeys
        .map((key) => toNumber(parsedProfile[key]))
        .filter((value): value is number => value !== null)
    : []

  const hasProfileWeights = profileWeights.length > 0
  const weightSource = hasProfileWeights ? "weight_profile" : "legacy_columns"

  const activeCriteria = criteriaKeys
    .map((key) => {
      const rawWeight = hasProfileWeights
        ? parsedProfile?.[key]
        : (problem as unknown as Record<string, unknown>)[key]
      const weight = toNumber(rawWeight) ?? 0
      return { key, name: criteriaMapping[key], weight }
    })
    .filter((criterion) => Number.isFinite(criterion.weight) && criterion.weight > 0)

  return { activeCriteria, weightSource }
}

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

export const getProblemLookup = (problemId: string) => {
  if (isUuid(problemId)) {
    return { column: "variant_id", value: problemId }
  }

  const numericId = Number(problemId)
  if (Number.isFinite(numericId)) {
    return { column: "id", value: numericId }
  }

  return { column: "id", value: problemId }
}

export const getProblemId = (problem: DatabaseProblem): string | null => {
  return problem.variant_id || problem.id || problem.template_id || null
}

export const getProblemScenario = (problem: DatabaseProblem): string => {
  return problem.scenario_core || problem.scenario || problem.content || ""
}

export const getProblemQuestion = (problem: DatabaseProblem): string => {
  return problem.customer_statement || problem.question || ""
}

export const parseRubricList = (value: unknown): string[] => {
  if (typeof value !== "string") {
    return []
  }
  return value
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean)
}

export const getProblemPoints = (problem: DatabaseProblem): number => {
  const value = toNumber(problem.total_points ?? problem.points)
  return value ?? 0
}

export const getProblemReadingTime = (problem: DatabaseProblem): number | undefined => {
  const value = toNumber(problem.reading_time)
  return value ?? undefined
}

export const getProblemObjectionType = (problem: DatabaseProblem): string => {
  return problem.objection_subtype || problem.topic || problem.theme || "General"
}
