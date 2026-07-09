import { supabaseAdmin } from '@/lib/supabase'
import React from 'react'
import Link from 'next/link'

type AdminResult = {
  id: string
  interview_id: string
  ai_score: number | null
  strengths: string | null
  weaknesses: string | null
  video_url: string | null
}

type Interview = {
  id: string
  candidate_id: string
  created_at: string
  status: string
  admin_results?: AdminResult[]
}

const mockInterviews: Interview[] = [
  {
    id: 'mock-int-123',
    candidate_id: 'mock-user-456',
    created_at: new Date().toISOString(),
    status: 'completed',
    admin_results: [
      {
        id: 'res-1',
        interview_id: 'mock-int-123',
        ai_score: 92,
        strengths: 'Excellent system design skills, clear communication',
        weaknesses: 'Slight hesitation on advanced React hooks',
        video_url: 'https://example.com/video.mp4',
      }
    ]
  },
  {
    id: 'mock-int-789',
    candidate_id: 'mock-user-012',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    status: 'completed',
    admin_results: [
      {
        id: 'res-2',
        interview_id: 'mock-int-789',
        ai_score: 75,
        strengths: 'Good fundamental knowledge of algorithms',
        weaknesses: 'Struggled with scaling concepts and database indexing',
        video_url: null,
      }
    ]
  }
]

export default async function AdminPage() {
  let interviews: Interview[] = []
  let errorMsg = null

  try {
    const { data, error } = await supabaseAdmin
      .from('interviews')
      .select('*, admin_results(*)')
      .order('created_at', { ascending: false })

    if (error) {
      errorMsg = error.message
      interviews = mockInterviews
    } else {
      interviews = data || []
    }
  } catch (err: any) {
    errorMsg = err.message
    interviews = mockInterviews
  }

  return (
    <div className="min-h-screen w-full bg-[#0a0a0a] text-zinc-100 font-sans relative overflow-x-hidden flex flex-col justify-between pb-12">
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-violet-600/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-600/5 blur-[120px] pointer-events-none" />

      <header className="w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between border-b border-zinc-900 z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-rose-600 to-orange-600 flex items-center justify-center">
            <span className="text-sm font-bold text-white">AD</span>
          </div>
          <span className="text-base font-bold tracking-tight bg-gradient-to-r from-zinc-50 to-zinc-400 bg-clip-text text-transparent">
            Admin Dashboard
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/" className="text-sm font-medium text-zinc-400 hover:text-zinc-200 transition-colors">
            Back to Home
          </Link>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto px-6 py-10 z-10 flex-1">
        
        {errorMsg && (
          <div className="mb-8 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
            <span className="text-amber-500 mt-0.5">⚠️</span>
            <div>
              <h3 className="text-sm font-semibold text-amber-500">Database Connection Error</h3>
              <p className="text-xs text-amber-400/80 mt-1">
                Could not load real data from Supabase ({errorMsg}). Displaying mock data instead for development purposes.
              </p>
            </div>
          </div>
        )}

        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Interview Results</h1>
            <p className="text-sm text-zinc-500 mt-1">Review AI evaluation scores, strengths, and weaknesses.</p>
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl border border-zinc-800/80 bg-zinc-900/40 backdrop-blur-md">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800/80 bg-zinc-950/50">
                <th className="px-6 py-4 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Candidate ID</th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-400 uppercase tracking-wider">AI Score</th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Strengths & Weaknesses</th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Recording</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {interviews.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-zinc-500">
                    No interviews found.
                  </td>
                </tr>
              ) : (
                interviews.map((interview) => {
                  const admin = interview.admin_results?.[0]
                  
                  return (
                    <tr key={interview.id} className="hover:bg-zinc-800/20 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-zinc-300">
                        <div className="truncate max-w-[150px]" title={interview.candidate_id}>
                          {interview.candidate_id}
                        </div>
                        <div className="text-[10px] text-zinc-500 mt-1">
                          {new Date(interview.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border
                          ${interview.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                            interview.status === 'in_progress' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 
                            'bg-violet-500/10 text-violet-400 border-violet-500/20'}`}>
                          {interview.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {admin?.ai_score !== undefined && admin?.ai_score !== null ? (
                          <div className="flex items-center gap-2">
                            <span className={`text-lg font-bold ${admin.ai_score >= 80 ? 'text-emerald-400' : admin.ai_score >= 60 ? 'text-amber-400' : 'text-rose-400'}`}>
                              {admin.ai_score}
                            </span>
                            <span className="text-xs text-zinc-600">/ 100</span>
                          </div>
                        ) : (
                          <span className="text-sm text-zinc-500">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 max-w-sm">
                        {admin?.strengths || admin?.weaknesses ? (
                          <div className="space-y-2 text-xs">
                            {admin.strengths && (
                              <div className="flex items-start gap-1.5">
                                <span className="text-emerald-500 mt-0.5">⊕</span>
                                <span className="text-zinc-300 line-clamp-2" title={admin.strengths}>{admin.strengths}</span>
                              </div>
                            )}
                            {admin.weaknesses && (
                              <div className="flex items-start gap-1.5">
                                <span className="text-rose-500 mt-0.5">⊖</span>
                                <span className="text-zinc-400 line-clamp-2" title={admin.weaknesses}>{admin.weaknesses}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-zinc-500">Pending analysis...</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {admin?.video_url ? (
                          <a
                            href={admin.video_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 border border-violet-600/20 rounded-lg text-xs font-semibold transition-colors"
                          >
                            <span>▶</span> Play Video
                          </a>
                        ) : (
                          <span className="text-xs text-zinc-600">Not available</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}

