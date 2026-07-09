import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/../lib/supabaseClient'

export async function POST(req: Request) {
  try {
    const { interviewId, roomName } = await req.json()

    if (!interviewId || !roomName) {
      return NextResponse.json({ error: 'interviewId and roomName are required' }, { status: 400 })
    }

    // Update interview status to in_progress and set started_at
    const { error: updateErr } = await supabaseAdmin
      .from('interviews')
      .update({
        status: 'in_progress',
        started_at: new Date().toISOString(),
      })
      .eq('id', interviewId)

    if (updateErr) {
      console.warn('Failed to update interview status in DB:', updateErr)
    }

    // Insert initial empty row in admin_results if not exists
    const { error: resultsErr } = await supabaseAdmin
      .from('admin_results')
      .insert({
        interview_id: interviewId,
        transcript: [],
        video_url: null,
      })
      .select()
      .single()

    if (resultsErr && !resultsErr.message.includes('duplicate key')) {
      console.warn('Failed to insert initial admin_results:', resultsErr)
    }

    // Call the Agent worker's /jobs/start endpoint
    const agentPort = process.env.AGENT_PORT || '4000'
    const agentUrl = `http://localhost:${agentPort}/jobs/start`
    const agentKey = process.env.AGENT_API_KEY || ''

    console.log(`Triggering agent worker at ${agentUrl} for room ${roomName}...`)

    const agentRes = await fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Key': agentKey,
      },
      body: JSON.stringify({
        roomName,
        interview_id: interviewId,
      }),
    })

    if (!agentRes.ok) {
      const errText = await agentRes.text()
      console.error('Agent worker failed to start job:', errText)
      return NextResponse.json({ error: `Agent worker failed: ${errText}` }, { status: 500 })
    }

    const agentData = await agentRes.json()

    return NextResponse.json({ ok: true, agentData })
  } catch (err: any) {
    console.error('Error starting interview job:', err)
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
