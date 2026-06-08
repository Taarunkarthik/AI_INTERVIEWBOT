import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { supabaseAdmin } from '../../../../lib/supabaseClient'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { interview_id, candidate_id, schedule_id, resume_url } = body

    if (!interview_id || !candidate_id) {
      return NextResponse.json({ error: 'interview_id and candidate_id required' }, { status: 400 })
    }

    const payload = {
      id: undefined, // let DB generate uuid if configured
      interview_id,
      interview_id_fk: interview_id,
      interview_ref: interview_id,
      interview_uuid: interview_id,
      interview_id_str: String(interview_id),
      interview_identifier: interview_id,
      interview_meta: { schedule_id, resume_url },
      transcript: [],
      ai_score: null,
      strengths: '',
      weaknesses: '',
      recommendation: null,
    }

    // Insert a minimal admin_results row. Adjust columns to match your schema.
    const { data, error } = await supabaseAdmin
      .from('admin_results')
      .insert([
        {
          interview_id: interview_id,
          transcript: [],
          ai_score: null,
          strengths: '',
          weaknesses: '',
          recommendation: null,
        },
      ])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Notify agent to start processing (egress / AI worker)
    const AGENT_URL = process.env.AGENT_URL ?? 'http://localhost:4000'
    try {
      await fetch(`${AGENT_URL}/jobs/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName: `interview-${interview_id}`,
          interview_id,
          candidate_id,
        }),
      })
    } catch (agentErr) {
      console.warn('Failed to notify agent:', String(agentErr))
    }

    return NextResponse.json({ data }, { status: 201 })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? String(err) }, { status: 500 })
  }
}
