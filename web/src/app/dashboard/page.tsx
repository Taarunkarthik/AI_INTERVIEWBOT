"use client"

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [schedules, setSchedules] = useState<any[]>([])
  const [interviews, setInterviews] = useState<any[]>([])
  
  // Form State
  const [scheduleDate, setScheduleDate] = useState('')
  const [scheduleTime, setScheduleTime] = useState('')
  const [resumeUrl, setResumeUrl] = useState<string | null>(null)
  const [uploadingResume, setUploadingResume] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/login')
        return
      }
      setUser(session.user)
      await loadData(session.user.id)
      setLoading(false)
    }
    checkUser()
  }, [router])

  const loadData = async (userId: string) => {
    // Fetch user's schedules
    const { data: scheds, error: schedsErr } = await supabase
      .from('schedules')
      .select('*')
      .eq('candidate_id', userId)
      .order('start_time', { ascending: true })

    if (scheds) {
      setSchedules(scheds)
    }

    // Fetch user's interviews
    const { data: ints, error: intsErr } = await supabase
      .from('interviews')
      .select('*, schedules(*)')
      .eq('candidate_id', userId)
      .order('started_at', { ascending: false })

    if (ints) {
      setInterviews(ints)
      // Check if there is already a resume uploaded in any interview
      const existingResume = ints.find((i) => i.resume_url)?.resume_url
      if (existingResume) {
        setResumeUrl(existingResume)
      }
    }
  }

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    setUploadingResume(true)
    setActionError(null)
    setActionSuccess(null)

    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `resume-${user.id}-${Date.now()}.${fileExt}`
      const filePath = `${user.id}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('resumes')
        .upload(filePath, file, { upsert: true })

      if (uploadError) throw uploadError

      const { data } = supabase.storage.from('resumes').getPublicUrl(filePath)
      setResumeUrl(data.publicUrl)
      
      // Update any scheduled interviews that don't have a resume_url yet
      const pendingIntIds = interviews
        .filter((i) => i.status === 'scheduled' && !i.resume_url)
        .map((i) => i.id)

      if (pendingIntIds.length > 0) {
        await supabase
          .from('interviews')
          .update({ resume_url: data.publicUrl })
          .in('id', pendingIntIds)
      }

      setActionSuccess('Resume uploaded successfully!')
      await loadData(user.id)
    } catch (err: any) {
      setActionError(err.message || 'Error uploading resume')
    } finally {
      setUploadingResume(false)
    }
  }

  const handleBookSlot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !scheduleDate || !scheduleTime) return

    setActionError(null)
    setActionSuccess(null)

    const startTime = new Date(`${scheduleDate}T${scheduleTime}`)
    const endTime = new Date(startTime.getTime() + 60 * 60 * 1000) // 1 hour slot

    try {
      // 1. Insert into schedules
      const { data: schedData, error: schedErr } = await supabase
        .from('schedules')
        .insert({
          candidate_id: user.id,
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          status: 'pending',
        })
        .select()
        .single()

      if (schedErr) throw schedErr

      // 2. Insert into interviews
      const { error: intErr } = await supabase
        .from('interviews')
        .insert({
          candidate_id: user.id,
          schedule_id: schedData.id,
          resume_url: resumeUrl,
          status: 'scheduled',
        })

      if (intErr) throw intErr

      setActionSuccess('Interview slot scheduled successfully!')
      setScheduleDate('')
      setScheduleTime('')
      await loadData(user.id)
    } catch (err: any) {
      setActionError(err.message || 'Error scheduling interview')
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    document.cookie = 'user_role=; path=/; max-age=0'
    router.push('/')
  }

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#0a0a0a] flex items-center justify-center text-zinc-400 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-violet-600/30 border-t-violet-500 rounded-full animate-spin" />
          <p className="text-sm font-semibold uppercase tracking-wider text-zinc-500 animate-pulse">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-[#0a0a0a] text-zinc-100 font-sans relative overflow-x-hidden flex flex-col justify-between pb-12">
      {/* Background decoration */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-violet-600/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-600/5 blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between border-b border-zinc-900 z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center">
            <span className="text-sm font-bold text-white">AI</span>
          </div>
          <span className="text-base font-bold tracking-tight bg-gradient-to-r from-zinc-50 to-zinc-400 bg-clip-text text-transparent">
            Candidate Portal
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-zinc-400 hidden sm:inline">{user?.email}</span>
          <button
            onClick={handleSignOut}
            className="px-4 py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl text-sm font-medium transition-all cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-7xl mx-auto px-6 py-10 z-10 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left column: Resume & Scheduling */}
        <div className="lg:col-span-1 space-y-8">
          
          {/* Resume Upload Card */}
          <div className="p-6 bg-zinc-900/40 border border-zinc-800/80 rounded-2xl backdrop-blur-md">
            <h2 className="text-lg font-bold mb-1">Resume Upload</h2>
            <p className="text-xs text-zinc-500 mb-4">Please upload your resume in PDF format. This will be analyzed by the interviewer bot.</p>
            
            {resumeUrl ? (
              <div className="mb-4 p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400 text-sm overflow-hidden">
                  <span className="text-lg">📄</span>
                  <span className="truncate">Resume Uploaded</span>
                </div>
                <a
                  href={resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-violet-400 hover:text-violet-300 underline underline-offset-2"
                >
                  View
                </a>
              </div>
            ) : (
              <div className="mb-4 p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl flex items-center gap-2 text-amber-500 text-xs">
                ⚠️ No resume uploaded yet
              </div>
            )}

            <label className="relative w-full py-3 px-4 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer flex items-center justify-center gap-2">
              <span className="text-zinc-300">{uploadingResume ? 'Uploading...' : 'Choose PDF File'}</span>
              <input
                type="file"
                accept=".pdf"
                disabled={uploadingResume}
                onChange={handleResumeUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* Schedule Form Card */}
          <div className="p-6 bg-zinc-900/40 border border-zinc-800/80 rounded-2xl backdrop-blur-md">
            <h2 className="text-lg font-bold mb-1">Schedule Interview</h2>
            <p className="text-xs text-zinc-500 mb-4">Book a 1-hour interview slot with our real-time voice agent.</p>
            
            {actionError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs text-center">
                {actionError}
              </div>
            )}
            {actionSuccess && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs text-center">
                {actionSuccess}
              </div>
            )}

            <form onSubmit={handleBookSlot} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1" htmlFor="date">
                  Select Date
                </label>
                <input
                  id="date"
                  type="date"
                  required
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-violet-600 transition-all text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1" htmlFor="time">
                  Select Time
                </label>
                <input
                  id="time"
                  type="time"
                  required
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-violet-600 transition-all text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 font-semibold rounded-xl text-sm transition-all duration-200 cursor-pointer shadow-lg shadow-violet-600/15"
              >
                Book Interview Slot
              </button>
            </form>
          </div>

        </div>

        {/* Right column: Interviews list */}
        <div className="lg:col-span-2 space-y-8">
          
          <div className="p-6 bg-zinc-900/40 border border-zinc-800/80 rounded-2xl backdrop-blur-md min-h-[400px] flex flex-col">
            <h2 className="text-xl font-bold mb-1">Your Interviews</h2>
            <p className="text-xs text-zinc-500 mb-6">Track scheduled sessions and access your live interview rooms.</p>

            {interviews.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <span className="text-4xl mb-3">📅</span>
                <h3 className="text-base font-semibold mb-1">No Interviews Scheduled</h3>
                <p className="text-xs text-zinc-600 max-w-xs leading-relaxed">
                  Use the scheduling form on the left to book a slot. Once booked, your room will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4 overflow-y-auto max-h-[500px] pr-2">
                {interviews.map((interview) => {
                  const schedule = interview.schedules
                  if (!schedule) return null
                  const startTime = new Date(schedule.start_time)
                  const isCompleted = interview.status === 'completed'
                  const isInProgress = interview.status === 'in_progress'
                  
                  return (
                    <div
                      key={interview.id}
                      className="p-5 bg-zinc-950 border border-zinc-900 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-zinc-800 transition-all"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">AI Technical Assessment</span>
                          <span
                            className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                              isCompleted
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : isInProgress
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : 'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                            }`}
                          >
                            {interview.status}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400">
                          {startTime.toLocaleDateString(undefined, {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}{' '}
                          at{' '}
                          {startTime.toLocaleTimeString(undefined, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Duration: 60 mins • {interview.resume_url ? 'Resume Attached' : 'No Resume Attached'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {isCompleted ? (
                          <div className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-xl flex items-center gap-1.5">
                            <span>✓</span> Completed
                          </div>
                        ) : (
                          <button
                            onClick={() => router.push(`/interview/${interview.id}`)}
                            className="w-full md:w-auto px-5 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-xs transition-all shadow-md shadow-violet-600/15 cursor-pointer flex items-center justify-center gap-1"
                          >
                            <span>🚀</span> Start Interview
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

        </div>

      </main>
    </div>
  )
}
