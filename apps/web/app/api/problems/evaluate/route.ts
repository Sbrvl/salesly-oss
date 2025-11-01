import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'
import type { DatabaseProblem } from '@/lib/types'
import { buildCriteria, getProblemLookup, getProblemQuestion, getProblemScenario, isUuid, parseRubricList } from '@/lib/problem-adapter'

export async function POST(request: NextRequest) {
  try {
    // 1. Verify user authentication
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Parse FormData from request
    const formData = await request.formData()
    const audioFile = formData.get('audio') as File | null
    const problemId = formData.get('problemId') as string | null
    const personalizedScenario = formData.get('personalizedScenario') as string | null
    const personalizedQuestion = formData.get('personalizedQuestion') as string | null

    if (!audioFile) {
      return NextResponse.json({ error: 'No audio file provided' }, { status: 400 })
    }

    if (!problemId) {
      return NextResponse.json({ error: 'problemId is required' }, { status: 400 })
    }

    // 3. Fetch complete problem data from Supabase
    console.log('Fetching problem data...', { problemId })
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
      console.error('Problem not found:', problemId)
      return NextResponse.json({ error: 'Problem not found' }, { status: 404 })
    }

    const problem = problemData as DatabaseProblem
    const resultProblemId = problem.variant_id || problemId
    console.log('Problem data fetched:', { title: problem.title, difficulty: problem.difficulty })

    // 4. Get OpenRouter API key
    const openRouterApiKey = process.env.OPENROUTER_API_KEY

    const baseUrl = process.env.AUTH0_BASE_URL || 'http://localhost:3000'

    // 5. Convert audio to text using Gemini 3 Pro Preview via OpenRouter
    console.log('Starting audio transcription...', { problemId, audioSize: audioFile.size, audioType: audioFile.type })
    const audioBuffer = await audioFile.arrayBuffer()
    const audioBase64 = Buffer.from(audioBuffer).toString('base64')
    const audioMimeType = audioFile.type || 'audio/webm'
    // Extract format from MIME type (e.g., 'audio/webm' -> 'webm')
    const audioFormat = audioMimeType.replace('audio/', '') || 'webm'

    let transcribedText = ''
    try {
      console.log('Calling Gemini 3 Pro Preview for transcription...')
      // Use Gemini 3 Pro Preview for audio transcription with correct OpenRouter format
      const transcriptionResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterApiKey}`,
          'HTTP-Referer': baseUrl,
          'X-Title': 'Salesly',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-3-flash-preview',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Please transcribe this audio recording of a sales response. Return only the transcribed text, nothing else.',
                },
                {
                  type: 'input_audio',
                  inputAudio: {
                    data: audioBase64,
                    format: audioFormat,
                  },
                },
              ],
            },
          ],
        }),
      })

      if (!transcriptionResponse.ok) {
        const errorText = await transcriptionResponse.text()
        console.error('Transcription API error:', errorText)
        throw new Error(`Failed to transcribe audio: ${errorText}`)
      }

      const transcriptionData = await transcriptionResponse.json()
      console.log('Transcription response received:', { hasContent: !!transcriptionData.choices?.[0]?.message?.content })
      transcribedText = transcriptionData.choices?.[0]?.message?.content || ''
      
      if (!transcribedText.trim()) {
        console.warn('Transcription returned empty text', transcriptionData)
      } else {
        console.log('Transcription successful, length:', transcribedText.length)
      }
    } catch (transcriptionError) {
      console.error('Error transcribing audio:', transcriptionError)
      return NextResponse.json(
        { error: 'Failed to transcribe audio', details: transcriptionError instanceof Error ? transcriptionError.message : 'Unknown error' },
        { status: 500 }
      )
    }

    if (!transcribedText.trim()) {
      return NextResponse.json({ error: 'No text could be extracted from audio' }, { status: 400 })
    }

    // 6. Build criteria list with weights (only include criteria with weight > 0)
    console.log('Building criteria list...')
    const { activeCriteria, weightSource } = buildCriteria(problem)

    console.log('Active criteria:', activeCriteria.length, activeCriteria.map(c => c.name))

    if (activeCriteria.length === 0) {
      console.error('No active criteria found for problem')
      return NextResponse.json({ error: 'No evaluation criteria found for this problem' }, { status: 400 })
    }

    // 7. Build evaluation prompt for Gemini 3 Flash
    const criteriaList = activeCriteria
      .map((c) => `- ${c.name} (weight: ${c.weight})`)
      .join('\n')

    const criteriaTotalWeight = activeCriteria.reduce((sum, c) => sum + c.weight, 0)
    
    // Use personalized data if available, fallback to generic problem data
    const scenarioToUse = personalizedScenario || getProblemScenario(problem)
    const questionToUse =
      personalizedQuestion || getProblemQuestion(problem) || 'How would you respond to this situation?'

    const rubricMustCover = parseRubricList(problem.rubric_must_cover)
    const rubricGoodToCover = parseRubricList(problem.rubric_good_to_cover)
    const rubricRedFlags = parseRubricList(problem.rubric_red_flags)

    const rubricBlocks = [
      rubricMustCover.length > 0
        ? `Rubric - Must Cover:\n${rubricMustCover.map((item) => `- ${item}`).join('\n')}`
        : null,
      rubricGoodToCover.length > 0
        ? `Rubric - Good to Cover:\n${rubricGoodToCover.map((item) => `- ${item}`).join('\n')}`
        : null,
      rubricRedFlags.length > 0
        ? `Rubric - Red Flags:\n${rubricRedFlags.map((item) => `- ${item}`).join('\n')}`
        : null,
      problem.example_good_response
        ? `Example Good Response (for reference only, do NOT copy verbatim):\n"${problem.example_good_response}"`
        : null,
    ].filter(Boolean)

    const metadataLines = [
      problem.topic ? `Topic: ${problem.topic}` : null,
      problem.objection_subtype ? `Objection Subtype: ${problem.objection_subtype}` : null,
      problem.competency_primary ? `Primary Competency: ${problem.competency_primary}` : null,
      problem.competency_secondary ? `Secondary Competency: ${problem.competency_secondary}` : null,
      problem.industry ? `Industry: ${problem.industry}` : null,
      problem.persona ? `Persona: ${problem.persona}` : null,
      problem.company_size ? `Company Size: ${problem.company_size}` : null,
      problem.deal_stage ? `Deal Stage: ${problem.deal_stage}` : null,
      problem.channel ? `Channel: ${problem.channel}` : null,
      problem.region ? `Region: ${problem.region}` : null,
      problem.constraints ? `Constraints: ${problem.constraints}` : null,
      problem.product_context ? `Product Context: ${problem.product_context}` : null,
    ].filter(Boolean)

    const metadataBlock = metadataLines.length > 0 ? `Additional Context:\n${metadataLines.join('\n')}\n` : ''
    
    const systemPrompt =
      'You are a fair and accurate sales evaluation AI. Your role is to evaluate sales responses accurately and provide personalized, specific feedback. You must be precise, fair in grading, and reference actual content from the response. Never use generic feedback or make up information. Reward good responses with appropriate scores - good responses should receive 70-90, excellent responses should receive 85-100.'

    const userPrompt = `Problem Context:
Title: ${problem.title}
Difficulty: ${problem.difficulty}
${metadataBlock}Scenario: ${scenarioToUse}
Question/Objection: ${questionToUse}

User's Response (Transcribed):
"${transcribedText}"

Evaluation Criteria (with weights) - YOU MUST ONLY USE THESE CRITERIA:
${criteriaList}

Total Weight Sum: ${criteriaTotalWeight}

${rubricBlocks.length > 0 ? `${rubricBlocks.join('\n\n')}\n\n` : ''}CRITICAL INSTRUCTIONS:
1. You MUST only evaluate using the criteria listed above with their exact weights. Do not add criteria, remove criteria, or change weights. Only evaluate the ${activeCriteria.length} criteria provided.

2. Be FAIR and ACCURATE in your grading. Scores should reflect actual performance:
   - Excellent responses (outstanding, demonstrates mastery): 85-100
   - Good responses (solid performance, meets expectations well): 70-84
   - Average responses (adequate but could improve): 55-69
   - Poor responses (significant issues, below expectations): 0-54
   Reward good responses appropriately. If a response is genuinely good, score it in the 70-90 range. Only use 50-60 for truly mediocre or average responses.

3. All feedback MUST be personalized and reference specific content from the user's transcribed response:
   - Quote specific words, phrases, or sentences from the response
   - Reference specific moments or concepts mentioned
   - Generic feedback like "good job", "try harder", "be more professional" is NOT acceptable
   - Each tip, strength, and area to avoid must cite what the user actually said or didn't say

4. Do NOT make up information. Only use:
   - The scenario provided above
   - The question/objection provided above
   - The exact transcribed user response provided above
   - The rubric guidance (must cover, good to cover, red flags) if provided
   Do not invent details, assume context, or add information not present in these sources.

5. Calculate weighted overall score using ONLY the provided criteria weights:
   overall_score = sum(criterion_score × criterion_weight) / sum(all_weights)
   Use the exact weights provided: ${activeCriteria.map(c => `${c.name}=${c.weight}`).join(', ')}
   Total weight sum: ${criteriaTotalWeight}

Task:
1. Evaluate the user's response against EACH of the ${activeCriteria.length} criteria listed above (no more, no less)
2. Score each criterion from 0-100 based on how well the response demonstrates that quality (be fair and accurate)
3. Provide personalized feedback that references specific parts of the transcribed response
4. Calculate weighted overall score using the exact weights provided

Output Format (strictly valid JSON):
{
  "criteria_scores": [
    { "name": "Customer Satisfaction", "score": 65, "feedback": "Specific explanation referencing what user said" }
  ],
  "overall_score": 68,
  "feedback": {
    "tips": ["Specific tip referencing user's actual words: 'When you said X, you could improve by Y'"],
    "strengths": ["Specific strength: 'Your mention of X was effective because...'"],
    "areas_to_avoid": ["Specific issue: 'You said X, but this could be improved by...'"]
  }
}

Remember:
- Only evaluate the ${activeCriteria.length} criteria provided with their exact weights
- Be fair and accurate - good responses deserve good scores (70-90), excellent responses deserve excellent scores (85-100)
- All feedback must quote or reference specific content from the transcribed response
- No generic feedback allowed
- No hallucination - only use scenario, question, and transcribed response`

    // 8. Call Gemini 3 Flash Preview for evaluation
    console.log('Calling Gemini 3 Flash Preview for evaluation...', { transcribedLength: transcribedText.length, criteriaCount: activeCriteria.length, criteriaTotalWeight })
    let evaluationResponse
    try {
      const geminiResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterApiKey}`,
          'HTTP-Referer': baseUrl,
          'X-Title': 'Salesly',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-3-flash-preview',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
        }),
      })

      if (!geminiResponse.ok) {
        const errorText = await geminiResponse.text()
        console.error('Gemini evaluation API error:', errorText)
        throw new Error(`Failed to evaluate response: ${errorText}`)
      }

      evaluationResponse = await geminiResponse.json()
      console.log('Evaluation response received:', { hasChoices: !!evaluationResponse.choices })
    } catch (evaluationError) {
      console.error('Error calling Gemini API for evaluation:', evaluationError)
      // Fallback to mock data if AI evaluation fails
      const mockEvaluation = {
        overallScore: 75,
        criteria: activeCriteria.map((c) => ({ name: c.name, score: 75 })),
        analysis: [
          {
            type: 'warning',
            message: 'AI evaluation temporarily unavailable. Please try again.',
          },
        ],
      }
      return NextResponse.json(mockEvaluation)
    }

    // 9. Parse AI response
    const aiContent = evaluationResponse.choices?.[0]?.message?.content
    if (!aiContent) {
      console.error('No content in AI response:', evaluationResponse)
      // Fallback to mock data if no content
      const mockEvaluation = {
        overallScore: 75,
        criteria: activeCriteria.map((c) => ({ name: c.name, score: 75 })),
        analysis: [
          {
            type: 'warning',
            message: 'AI evaluation returned no content. Please try again.',
          },
        ],
      }
      return NextResponse.json(mockEvaluation)
    }

    let parsedResponse
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = aiContent.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        parsedResponse = JSON.parse(jsonMatch[0])
      } else {
        parsedResponse = JSON.parse(aiContent)
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError, 'Content:', aiContent)
      throw new Error('Failed to parse AI response')
    }

    // 10. Calculate weighted overall score
    console.log('Calculating weighted score...', { criteriaScoresCount: parsedResponse.criteria_scores?.length || 0 })
    const normalizeCriterionName = (value: string) =>
      value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

    const criteriaAliases = new Map<string, string>()
    activeCriteria.forEach((criterion) => {
      criteriaAliases.set(normalizeCriterionName(criterion.name), criterion.key)
      criteriaAliases.set(normalizeCriterionName(criterion.key), criterion.key)
      criteriaAliases.set(
        normalizeCriterionName(criterion.key.replace(/^weight_/, '').replace(/_/g, ' ')),
        criterion.key
      )
    })

    const criteriaScores = Array.isArray(parsedResponse.criteria_scores) ? parsedResponse.criteria_scores : []
    const criteriaScoresByKey = new Map<string, number>()
    const criteriaFeedbackByKey = new Map<string, string>()
    const unknownCriteria: string[] = []

    criteriaScores.forEach((criterion: { name?: string; score?: number; feedback?: string }) => {
      const rawName = typeof criterion?.name === 'string' ? criterion.name : ''
      const rawScore = typeof criterion?.score === 'number' ? criterion.score : Number(criterion?.score)
      const key = criteriaAliases.get(normalizeCriterionName(rawName))

      if (!key || !Number.isFinite(rawScore)) {
        if (rawName) {
          unknownCriteria.push(rawName)
        }
        return
      }

      const clampedScore = Math.max(0, Math.min(100, rawScore))
      criteriaScoresByKey.set(key, clampedScore)

      if (typeof criterion?.feedback === 'string' && criterion.feedback.trim().length > 0) {
        criteriaFeedbackByKey.set(key, criterion.feedback)
      }
    })

    let weightedScore = 0
    let totalWeight = 0
    const missingCriteria: string[] = []

    activeCriteria.forEach((criterion) => {
      const score = criteriaScoresByKey.get(criterion.key)
      if (score === undefined) {
        missingCriteria.push(criterion.name)
        return
      }
      weightedScore += score * criterion.weight
      totalWeight += criterion.weight
      console.log(`  ${criterion.name}: score=${score}, weight=${criterion.weight}`)
    })

    const calculatedOverallScore = totalWeight > 0 ? Math.round(weightedScore / totalWeight) : parsedResponse.overall_score || 0
    console.log('Weighted overall score calculated:', calculatedOverallScore, { totalWeight, weightedSum: weightedScore })

    // 11. Format response to match FeedbackConsole interface
    const formattedCriteria = activeCriteria.map((criterion) => ({
      name: criterion.name,
      score: criteriaScoresByKey.get(criterion.key) ?? 0,
      feedback: criteriaFeedbackByKey.get(criterion.key),
    }))

    const analysis: Array<{ type: string; message: string }> = []

    if (missingCriteria.length > 0) {
      analysis.push({
        type: 'warning',
        message: `Evaluation note: Missing criteria scores for ${missingCriteria.join(', ')}. Overall score computed from the available criteria.`,
      })
    }

    if (unknownCriteria.length > 0) {
      analysis.push({
        type: 'warning',
        message: `Evaluation note: Unrecognized criteria returned by AI: ${unknownCriteria.join(', ')}.`,
      })
    }

    // Add tips
    if (parsedResponse.feedback?.tips) {
      parsedResponse.feedback.tips.forEach((tip: string) => {
        analysis.push({ type: 'tip', message: `Tip: ${tip}` })
      })
    }

    // Add strengths
    if (parsedResponse.feedback?.strengths) {
      parsedResponse.feedback.strengths.forEach((strength: string) => {
        analysis.push({ type: 'success', message: `Excellent: ${strength}` })
      })
    }

    // Add areas to avoid
    if (parsedResponse.feedback?.areas_to_avoid) {
      parsedResponse.feedback.areas_to_avoid.forEach((area: string) => {
        analysis.push({ type: 'warning', message: `Avoid: ${area}` })
      })
    }

    const evaluationContext = {
      weight_source: weightSource,
      criteria: activeCriteria.map((criterion) => ({
        name: criterion.name,
        weight: criterion.weight,
        feedback: criteriaFeedbackByKey.get(criterion.key) || null,
      })),
      rubric: {
        must_cover: rubricMustCover,
        good_to_cover: rubricGoodToCover,
        red_flags: rubricRedFlags,
      },
      example_good_response: problem.example_good_response || null,
    }

    const finalEvaluation = {
      overallScore: calculatedOverallScore,
      criteria: formattedCriteria,
      analysis: analysis.length > 0 ? analysis : [
        {
          type: 'tip',
          message: 'Continue practicing to improve your sales skills!',
        },
      ],
      context: evaluationContext,
    }

    console.log('Final evaluation prepared:', { 
      overallScore: finalEvaluation.overallScore, 
      criteriaCount: finalEvaluation.criteria.length,
      analysisCount: finalEvaluation.analysis.length 
    })

    // 12. Get user record first (needed for results table operations)
    // Order by created_at DESC to get the most recent record if duplicates exist
    // Use limit(1) to handle cases where multiple records match
    const auth0Id = session.user.sub // auth0_id
    console.log('Fetching user record...', { auth0Id })
    const { data: userDataResult, error: userError } = await supabaseAdmin
      .from('users')
      .select('id, auth0_id, email')
      .eq('auth0_id', auth0Id)
      .order('created_at', { ascending: false })
      .limit(1)

    if (userError) {
      console.error('Error fetching user record:', userError)
      return NextResponse.json(
        { error: 'Failed to fetch user record', details: userError.message },
        { status: 500 }
      )
    }

    // Handle array result - take the first record (most recent if duplicates exist)
    const userRecord = Array.isArray(userDataResult) ? (userDataResult[0] || null) : userDataResult

    if (!userRecord || !userRecord.id) {
      console.error('User not found in database or missing id field', { 
        auth0Id, 
        userDataResult,
        userRecord 
      })
      return NextResponse.json(
        { error: 'User not found in database. Please complete onboarding first.' },
        { status: 404 }
      )
    }

    const userId = userRecord.id // Use UUID for results table operations
    // auth0Id already defined above from session.user.sub, reuse it
    // userRecord.auth0_id should match session.user.sub since we queried by it
    
    // Validate userId is a valid UUID string
    if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
      console.error('Invalid user ID:', { userId, userRecord })
      return NextResponse.json(
        { error: 'Invalid user ID. Please complete onboarding again.' },
        { status: 400 }
      )
    }

    console.log('User record found:', { 
      userId, 
      auth0Id: userRecord.auth0_id,
      email: userRecord.email,
      userIdType: typeof userId,
      userIdLength: userId?.length
    })

    // Verify the problem exists
    const { data: problemVerify, error: problemVerifyError } = await supabaseAdmin
      .from('problems')
      .select('id, variant_id')
      .eq(column, value)
      .maybeSingle()

    if (problemVerifyError || !problemVerify) {
      console.error('Problem ID verification failed:', { 
        problemId, 
        problemVerifyError,
        problemVerify 
      })
      return NextResponse.json(
        { error: 'Problem not found. Please try again.' },
        { status: 404 }
      )
    }

    const feedbackSummary = analysis.map((a) => a.message).join(' ')
    console.log('Saving result to database...', { userId, problemId: resultProblemId, score: calculatedOverallScore })

    // 13. Save result to database - try UUID first, fallback to auth0_id if foreign key error
    let userIdentifierForResults = userId // Track which identifier to use
    let usedAuth0Id = false
    
    // First check if result already exists (try with UUID first)
    const { data: existingResult, error: checkError } = await supabaseAdmin
      .from('results')
      .select('id')
      .eq('user_id', userId)
      .eq('problem_id', resultProblemId)
      .maybeSingle()

    if (checkError) {
      console.log('Check with UUID failed, trying with auth0_id...', checkError)
      // Try checking with auth0_id
      const { data: existingResultAuth0, error: checkErrorAuth0 } = await supabaseAdmin
        .from('results')
        .select('id')
        .eq('user_id', auth0Id)
        .eq('problem_id', resultProblemId)
        .maybeSingle()
      
      if (!checkErrorAuth0 && existingResultAuth0) {
        userIdentifierForResults = auth0Id
        usedAuth0Id = true
        console.log('Found existing result using auth0_id')
      }
    }

    let saveError
    let saveSuccess = false
    
    // Try saving with UUID first
    try {
      if (existingResult) {
        // Update existing result
        console.log('Updating existing result...', { resultId: existingResult.id })
        const { error } = await supabaseAdmin
          .from('results')
          .update({
            score: calculatedOverallScore,
            feedback: feedbackSummary,
          })
          .eq('id', existingResult.id)
        saveError = error
        if (error) {
          throw error
        } else {
          saveSuccess = true
          console.log('Result updated successfully with UUID')
        }
      } else {
        // Insert new result
        console.log('Inserting new result with UUID...', { userId, problemId: resultProblemId })
        const { data: insertedResult, error } = await supabaseAdmin
          .from('results')
          .insert({
            user_id: userId,
            problem_id: resultProblemId,
            score: calculatedOverallScore,
            feedback: feedbackSummary,
          })
          .select('id')
          .single()
        saveError = error
        if (error) {
          throw error
        } else {
          saveSuccess = true
          console.log('Result inserted successfully with UUID:', insertedResult)
        }
      }
    } catch (firstError: any) {
      // If foreign key constraint error, try with auth0_id
      if (firstError?.code === '23503' || (firstError?.message && firstError.message.includes('foreign key'))) {
        console.log('Foreign key error with UUID, trying with auth0_id...', firstError)
        usedAuth0Id = true
        userIdentifierForResults = auth0Id
        
        try {
          // Check if result exists with auth0_id
          const { data: existingResultAuth0 } = await supabaseAdmin
            .from('results')
            .select('id')
            .eq('user_id', auth0Id)
            .eq('problem_id', resultProblemId)
            .maybeSingle()
          
          if (existingResultAuth0) {
            // Update existing result
            console.log('Updating existing result with auth0_id...', { resultId: existingResultAuth0.id })
            const { error } = await supabaseAdmin
              .from('results')
              .update({
                score: calculatedOverallScore,
                feedback: feedbackSummary,
              })
              .eq('id', existingResultAuth0.id)
            saveError = error
            if (error) {
              throw error
            } else {
              saveSuccess = true
              console.log('Result updated successfully with auth0_id')
            }
          } else {
            // Insert new result with auth0_id
            console.log('Inserting new result with auth0_id...', { auth0Id, problemId: resultProblemId })
            const { data: insertedResult, error } = await supabaseAdmin
              .from('results')
              .insert({
                user_id: auth0Id,
                problem_id: resultProblemId,
                score: calculatedOverallScore,
                feedback: feedbackSummary,
              })
              .select('id')
              .single()
            saveError = error
            if (error) {
              throw error
            } else {
              saveSuccess = true
              console.log('Result inserted successfully with auth0_id:', insertedResult)
            }
          }
        } catch (secondError) {
          saveError = secondError
          console.error('Error saving result with auth0_id:', secondError)
        }
      } else {
        saveError = firstError
        console.error('Error saving result (not a foreign key error):', firstError)
      }
    }

    if (saveError) {
      console.error('Error saving result:', saveError, {
        triedWith: usedAuth0Id ? 'auth0_id' : 'UUID',
        userId,
        auth0Id
      })
      // Continue anyway - return evaluation even if save fails
    } else if (saveSuccess) {
      console.log('Result saved successfully to database', { 
        userId: userIdentifierForResults, 
        problemId: resultProblemId, 
        score: calculatedOverallScore,
        usedIdentifier: usedAuth0Id ? 'auth0_id' : 'UUID'
      })
    }

    // 14. Update user's total_points and average_score (always execute after result save attempt)
    // Update statistics even if result save had an error, to keep stats in sync
    // Use the same identifier that worked for the results insert (UUID or auth0_id)
    console.log('Starting user statistics update...', { 
      identifier: userIdentifierForResults,
      type: usedAuth0Id ? 'auth0_id' : 'UUID'
    })
    
    // Difficulty weights (equal, in range 0.5–1.5): score × weight per result
    const DIFFICULTY_WEIGHT: Record<string, number> = {
      Easy: 1,
      Medium: 1,
      Hard: 1,
    }

    // Calculate total_points: sum over all results of (score × difficulty weight)
    let totalPoints = 0
    try {
      console.log('Calculating total_points (score × weight)...')
      const { data: allResults, error: resultsError } = await supabaseAdmin
        .from('results')
        .select('score, problem_id')
        .eq('user_id', userIdentifierForResults)

      if (resultsError) {
        console.error('Error fetching results for total_points:', resultsError)
      } else if (allResults && allResults.length > 0) {
        const problemIds = [...new Set(allResults.map((r: any) => r.problem_id).filter(Boolean))]
        const uuidIds = problemIds.filter((id: any) => isUuid(String(id))).map((id: any) => String(id))
        const numericIds = problemIds
          .filter((id: any) => !isUuid(String(id)))
          .map((id: any) => Number(id))
          .filter((id: number) => Number.isFinite(id))

        const problemDifficultyMap: Record<string, string> = {}

        if (uuidIds.length > 0) {
          const { data: problemsByUuid } = await supabaseAdmin
            .from('problems')
            .select('variant_id, difficulty')
            .in('variant_id', uuidIds)
          if (problemsByUuid) {
            problemsByUuid.forEach((p: any) => {
              problemDifficultyMap[String(p.variant_id)] = p.difficulty || 'Medium'
            })
          }
        }
        if (numericIds.length > 0) {
          const { data: problemsById } = await supabaseAdmin
            .from('problems')
            .select('id, difficulty')
            .in('id', numericIds)
          if (problemsById) {
            problemsById.forEach((p: any) => {
              problemDifficultyMap[String(p.id)] = p.difficulty || 'Medium'
            })
          }
        }

        totalPoints = allResults.reduce((sum: number, r: any) => {
          const score = typeof r.score === 'number' ? r.score : Number(r.score) || 0
          const difficulty = problemDifficultyMap[String(r.problem_id)] || 'Medium'
          const weight = DIFFICULTY_WEIGHT[difficulty] ?? 1
          return sum + score * weight
        }, 0)

        console.log('Total points calculated:', totalPoints, { resultCount: allResults.length })
      }
    } catch (totalPointsError) {
      console.error('Error calculating total_points:', totalPointsError)
      // Continue with totalPoints = 0
    }

    // Calculate average_score independently: average of all scores (as decimal 0-1)
    let averageScore = 0
    try {
      console.log('Calculating average_score...')
      const { data: allResults, error: allResultsError } = await supabaseAdmin
        .from('results')
        .select('score')
        .eq('user_id', userIdentifierForResults)

      if (allResultsError) {
        console.error('Error fetching all results:', allResultsError)
      } else {
        const resultCount = allResults?.length || 0
        console.log('Found results for average calculation:', resultCount)
        
        if (resultCount > 0) {
          const sum = allResults.reduce((sum: number, r: any) => sum + (r.score || 0), 0)
          averageScore = sum / resultCount / 100
          console.log('Average score calculated:', averageScore, { sum, count: resultCount, averageScoreRaw: sum / resultCount })
        }
      }
    } catch (averageScoreError) {
      console.error('Error calculating average_score:', averageScoreError)
      // Continue with averageScore = 0
    }

    // Update user record with both values (always execute, even if calculations had issues)
    // Use the original userId (UUID) for updating users table, not the identifier used for results
    console.log('Updating user record with statistics...', { 
      userId, 
      totalPoints, 
      averageScore,
      resultsIdentifier: userIdentifierForResults
    })
    const { data: updateData, error: updateError } = await supabaseAdmin
      .from('users')
      .update({
        total_points: totalPoints,
        average_score: averageScore,
      })
      .eq('id', userId)
      .select('total_points, average_score')

    if (updateError) {
      console.error('Error updating user statistics:', updateError)
    } else {
      console.log('User statistics updated successfully:', { 
        totalPoints, 
        averageScore,
        updatedRecord: updateData?.[0] 
      })
    }

    return NextResponse.json(finalEvaluation)
  } catch (error) {
    console.error('Error in evaluation route:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
