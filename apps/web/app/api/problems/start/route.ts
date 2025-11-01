import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'
import { getProblemLookup, getProblemQuestion, getProblemScenario } from '@/lib/problem-adapter'

export async function POST(request: NextRequest) {
  try {
    // 1. Verify user authentication
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Get problemId from request body
    const body = await request.json()
    const { problemId } = body

    if (!problemId) {
      return NextResponse.json({ error: 'problemId is required' }, { status: 400 })
    }

    // 3. Fetch user data from Supabase
    // Order by created_at DESC to get the most recent record if duplicates exist
    // Use limit(1) to handle cases where multiple records match
    const { data: userDataResult, error: userError } = await supabaseAdmin
      .from('users')
      .select('industry, sale_type, product_description')
      .eq('auth0_id', session.user.sub)
      .order('created_at', { ascending: false })
      .limit(1)

    if (userError) {
      console.error('Error fetching user data:', userError)
      return NextResponse.json(
        { error: 'Failed to fetch user data', details: userError.message },
        { status: 500 }
      )
    }

    // Handle array result - take the first record (most recent if duplicates exist)
    const userData = Array.isArray(userDataResult) ? (userDataResult[0] || null) : userDataResult

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Validate required user fields
    if (!userData.industry || !userData.sale_type || !userData.product_description) {
      return NextResponse.json(
        { error: 'User profile incomplete. Please complete onboarding.' },
        { status: 400 }
      )
    }

    // 4. Fetch problem data from Supabase
    const { column, value } = getProblemLookup(problemId)
    const { data: problemData, error: problemError } = await supabaseAdmin
      .from('problems')
      .select('*')
      .eq(column, value)
      .maybeSingle()

    if (problemError) {
      console.error('Error fetching problem data:', problemError)
      return NextResponse.json(
        { error: 'Failed to fetch problem data', details: problemError.message },
        { status: 500 }
      )
    }

    if (!problemData) {
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 })
    }

    // Use scenario/question if available
    const genericScenario = getProblemScenario(problemData) || ''
    const genericQuestion = getProblemQuestion(problemData) || 'How would you respond to this situation?'
    const topic = problemData.topic || problemData.objection_subtype || 'General Sales'

    // 5. Construct prompt for OpenRouter AI
    const systemPrompt =
      'You are an expert sales simulation engine. Your goal is to rewrite a generic sales objection into a hyper-realistic scenario specific to the user\'s product.'

    const userPrompt = `User Context:
Industry: ${userData.industry}
Sale Type: ${userData.sale_type}
Product: ${userData.product_description}

Generic Problem:
Topic: ${topic}
Generic Scenario: ${genericScenario}
Generic Question: ${genericQuestion}

Task: Rewrite the Scenario and Question to fit the User Context perfectly. Keep the core difficulty and objection type the same, but change the terminology to match their industry. Keep the scenario concise and shorter. Make the objection/question sound like a real customer objection or question - use natural, direct language as if a customer is speaking. Output strictly valid JSON: { "personalized_scenario": "...", "personalized_question": "..." }`

    // 6. Call OpenRouter AI API
    const openRouterApiKey = process.env.OPENROUTER_API_KEY

    if (!openRouterApiKey) {
      console.error('OpenRouter API key is missing')
      return NextResponse.json(
        { error: 'OpenRouter API key not configured' },
        { status: 500 }
      )
    }

    const baseUrl = process.env.AUTH0_BASE_URL || 'http://localhost:3000'

    console.log('Calling OpenRouter for personalization...', { 
      problemId, 
      model: 'google/gemini-2.0-flash-001',
      hasApiKey: !!openRouterApiKey,
      apiKeySource: process.env.OPENROUTER_API_KEY ? 'env' : 'hardcoded'
    })

    const openRouterResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openRouterApiKey}`,
        'HTTP-Referer': baseUrl,
        'X-Title': 'Salesly',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.0-flash-001',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    })

    if (!openRouterResponse.ok) {
      const errorText = await openRouterResponse.text()
      let errorDetails
      try {
        errorDetails = JSON.parse(errorText)
      } catch {
        errorDetails = { message: errorText }
      }

      console.error('OpenRouter API error:', {
        status: openRouterResponse.status,
        statusText: openRouterResponse.statusText,
        errorDetails,
      })

      // Handle 401 authentication errors specifically
      if (openRouterResponse.status === 401) {
        return NextResponse.json(
          { 
            error: 'OpenRouter authentication failed', 
            details: errorDetails.error?.message || 'Invalid API key. Please check your OpenRouter API key configuration.',
            code: 401
          },
          { status: 401 }
        )
      }

      return NextResponse.json(
        { error: 'Failed to personalize problem', details: errorDetails.error?.message || errorText },
        { status: openRouterResponse.status }
      )
    }

    const aiData = await openRouterResponse.json()
    const aiContent = aiData.choices?.[0]?.message?.content

    if (!aiContent) {
      console.error('No content in AI response:', aiData)
      return NextResponse.json({ error: 'Invalid response from AI' }, { status: 500 })
    }

    // 7. Parse AI response JSON
    // Extract JSON from the response (may have markdown code blocks)
    let parsedResponse
    try {
      // Try to extract JSON from markdown code blocks if present
      const jsonMatch = aiContent.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        parsedResponse = JSON.parse(jsonMatch[0])
        console.log('Parsed JSON from markdown code block')
      } else {
        parsedResponse = JSON.parse(aiContent)
        console.log('Parsed JSON directly')
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError, 'Content:', aiContent)
      return NextResponse.json({ error: 'Failed to parse AI response' }, { status: 500 })
    }

    console.log('Personalization successful:', {
      hasScenario: !!parsedResponse.personalized_scenario,
      hasQuestion: !!parsedResponse.personalized_question,
    })

    // 8. Return personalized data
    return NextResponse.json({
      scenario: parsedResponse.personalized_scenario || genericScenario,
      question: parsedResponse.personalized_question || genericQuestion,
    })
  } catch (error) {
    console.error('Unexpected error in /api/problems/start:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
