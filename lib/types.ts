// Database Problem type matching the SQL table schema
export interface DatabaseProblem {
  id?: string
  template_id?: string
  variant_id?: string
  title: string
  topic?: string
  objection_subtype?: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  competency_primary?: string
  competency_secondary?: string
  competency_tested?: string
  scenario?: string
  question?: string
  scenario_core?: string
  customer_statement?: string
  content?: string
  theme?: string
  industry?: string
  persona?: string
  company_size?: string
  deal_stage?: string
  channel?: string
  region?: string
  constraints?: string
  product_context?: string
  rubric_must_cover?: string
  rubric_good_to_cover?: string
  rubric_red_flags?: string
  example_good_response?: string
  tags?: string
  weight_profile?: Record<string, number> | string | null
  reading_time?: number | string | null
  points?: number | string | null
  total_points?: number | string | null
  // Criteria Weight Fields (legacy; floats 0.0 to 1.0)
  weight_customer_satisfaction?: number | string | null
  weight_customer_retention?: number | string | null
  weight_customer_loyalty?: number | string | null
  weight_complaint_prevention?: number | string | null
  weight_information_accuracy?: number | string | null
  weight_friendliness_tone?: number | string | null
  weight_customer_involvement?: number | string | null
  weight_meeting_needs?: number | string | null
  weight_punctuality?: number | string | null
  weight_professional_attitude?: number | string | null
  weight_attention_detail?: number | string | null
  weight_adaptability?: number | string | null
  weight_cooperation?: number | string | null
  weight_reliability?: number | string | null
  weight_presentation_clarity?: number | string | null
}
