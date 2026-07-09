import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function POST(req: Request) {
  try {
    const { interviewId } = await req.json()

    if (!interviewId) {
      return NextResponse.json({ error: 'interviewId is required' }, { status: 400 })
    }

    // 1. Update interview status to completed and set completed_at
    const { data: interviewData, error: updateErr } = await supabaseAdmin
      .from('interviews')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', interviewId)
      .select()
      .single()

    if (updateErr) {
      console.error('Failed to update interview status:', updateErr)
      return NextResponse.json({ error: 'Failed to update interview status' }, { status: 500 })
    }

    // 2. Fetch transcript from admin_results
    const { data: resultData, error: fetchErr } = await supabaseAdmin
      .from('admin_results')
      .select('*')
      .eq('interview_id', interviewId)
      .single()

    if (fetchErr) {
      console.warn('Could not fetch admin_results row:', fetchErr)
    }

    const transcript = resultData?.transcript || []
    const transcriptText = Array.isArray(transcript)
      ? transcript.map((turn: any) => `${turn.speaker}: ${turn.text}`).join('\n')
      : JSON.stringify(transcript)

    const resumeUrl = interviewData?.resume_url || ''

    // 3. Perform Post-Interview Analysis using OpenAI API
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      console.warn('OPENAI_API_KEY is not set. Skipping AI analysis.')
      return NextResponse.json({ ok: true, warning: 'OPENAI_API_KEY not configured, skipped AI analysis.' })
    }

    console.log(`Starting AI analysis for interview ${interviewId}...`)
    
    const prompt = `
      You are an expert technical recruiter and interviewer.
      Analyze the candidate's interview transcript and optional resume to evaluate their fit.
      
      Resume URL: ${resumeUrl || 'Not provided'}
      
      Transcript:
      ${transcriptText || 'No conversation recorded.'}

      Return a JSON object with the following fields:
      - ai_score: an integer score from 0 to 100
      - strengths: a clear paragraph summarizing candidate's strengths
      - weaknesses: a clear paragraph summarizing candidate's areas of improvement
      - recommendation: exactly "hire" or "no-hire"
    `

    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You evaluate technical interviews and return JSON matching the requested schema.' },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' },
      }),
    })

    if (!aiResponse.ok) {
      const errText = await aiResponse.text()
      console.error('OpenAI Chat Completion failed:', errText)
      throw new Error(`OpenAI API error: ${errText}`)
    }

    const aiData = await aiResponse.json()
    const resultObj = JSON.parse(aiData.choices[0].message.content || '{}')

    // 4. Update admin_results with the AI scores
    const { error: updateResultsErr } = await supabaseAdmin
      .from('admin_results')
      .update({
        ai_score: resultObj.ai_score ?? 50,
        strengths: resultObj.strengths ?? 'Analysis completed.',
        weaknesses: resultObj.weaknesses ?? 'Analysis completed.',
        recommendation: resultObj.recommendation === 'hire' ? 'hire' : 'no-hire',
      })
      .eq('interview_id', interviewId)

    if (updateResultsErr) {
      console.error('Failed to update admin_results with AI feedback:', updateResultsErr)
    }

    return NextResponse.json({ ok: true, results: resultObj })
  } catch (err: any) {
    console.error('Error during interview completion/analysis:', err)
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
