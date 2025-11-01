import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import type { DatabaseProblem } from '@/lib/types'

export async function POST() {
  try {
    // Define seed data with 3 realistic sales scenarios
    const seedProblems: Omit<DatabaseProblem, 'id'>[] = [
      // Scenario 1: Price Objection
      {
        title: "The 'Too Expensive' Objection",
        content: "Client says: $50k is way over budget.",
        difficulty: 'Hard',
        theme: 'Price Objection',
        points: 50,
        weight_meeting_needs: 0.5,
        weight_adaptability: 0.3,
        weight_friendliness_tone: 0.2,
        weight_customer_satisfaction: 0,
        weight_customer_retention: 0,
        weight_customer_loyalty: 0,
        weight_complaint_prevention: 0,
        weight_information_accuracy: 0,
        weight_customer_involvement: 0,
        weight_punctuality: 0,
        weight_professional_attitude: 0,
        weight_attention_detail: 0,
        weight_cooperation: 0,
        weight_reliability: 0,
        weight_presentation_clarity: 0,
      },
      // Scenario 2: Angry Client
      {
        title: "Service Outage Rage",
        content: "Client is yelling because the server is down.",
        difficulty: 'Medium',
        theme: 'Customer Service',
        points: 35,
        weight_friendliness_tone: 0.6,
        weight_complaint_prevention: 0.4,
        weight_customer_satisfaction: 0,
        weight_customer_retention: 0,
        weight_customer_loyalty: 0,
        weight_information_accuracy: 0,
        weight_customer_involvement: 0,
        weight_meeting_needs: 0,
        weight_punctuality: 0,
        weight_professional_attitude: 0,
        weight_attention_detail: 0,
        weight_adaptability: 0,
        weight_cooperation: 0,
        weight_reliability: 0,
        weight_presentation_clarity: 0,
      },
      // Scenario 3: Technical Objection
      {
        title: "Feature Comparison Challenge",
        content: "Client questions whether your product has the specific integration capabilities they need compared to competitors.",
        difficulty: 'Hard',
        theme: 'Technical Objection',
        points: 60,
        weight_information_accuracy: 0.4,
        weight_presentation_clarity: 0.3,
        weight_attention_detail: 0.2,
        weight_professional_attitude: 0.1,
        weight_customer_satisfaction: 0,
        weight_customer_retention: 0,
        weight_customer_loyalty: 0,
        weight_complaint_prevention: 0,
        weight_friendliness_tone: 0,
        weight_customer_involvement: 0,
        weight_meeting_needs: 0,
        weight_punctuality: 0,
        weight_adaptability: 0,
        weight_cooperation: 0,
        weight_reliability: 0,
      },
    ]

    // Insert problems into database
    const { data, error } = await supabaseAdmin
      .from('problems')
      .insert(seedProblems)
      .select()

    if (error) {
      console.error('Error seeding database:', error)
      return NextResponse.json(
        { error: 'Failed to seed database', details: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      message: 'Database seeded successfully',
      count: data?.length || 0,
      problems: data,
    })
  } catch (error) {
    console.error('Unexpected error seeding database:', error)
    return NextResponse.json(
      { error: 'Unexpected error occurred' },
      { status: 500 }
    )
  }
}
