"use client"

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

export default function Home() {
  const [session, setSession] = useState<any>(null)
  const [role, setRole] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) {
        // set role based on cookies or app metadata
        const uRole = session.user.app_metadata?.role || 'candidate'
        setRole(uRole)
      }
      setChecking(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) {
        const uRole = session.user.app_metadata?.role || 'candidate'
        setRole(uRole)
      } else {
        setRole(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <div className="min-h-screen w-full bg-[#030303] text-zinc-100 font-sans relative overflow-hidden flex flex-col justify-between">
      {/* Decorative Gradients */}
      <div className="absolute top-[-30%] left-[-10%] w-[80%] h-[80%] rounded-full bg-violet-600/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-30%] right-[-10%] w-[80%] h-[80%] rounded-full bg-indigo-600/10 blur-[150px] pointer-events-none" />
      
      {/* Navigation Header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between border-b border-zinc-900 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <span className="text-base font-bold text-white">AI</span>
          </div>
          <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-zinc-50 to-zinc-400 bg-clip-text text-transparent">
            AI Interviewer
          </span>
        </div>
        <div className="flex items-center gap-4">
          {checking ? (
            <div className="w-20 h-8 bg-zinc-800 animate-pulse rounded-lg" />
          ) : session ? (
            <Link
              href={role === 'admin' ? '/admin' : '/dashboard'}
              className="px-5 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl font-medium transition-all text-sm"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl font-semibold transition-all text-sm shadow-md shadow-violet-600/15"
            >
              Sign In
            </Link>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="w-full max-w-7xl mx-auto px-6 py-20 flex flex-col items-center justify-center text-center z-10 flex-1">
        {/* Banner badge */}
        <div className="mb-6 px-4 py-1.5 bg-violet-500/10 border border-violet-500/20 rounded-full text-violet-400 text-xs font-semibold tracking-wider uppercase inline-flex items-center gap-2">
          <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-ping" />
          Powered by Voice AI Realtime API
        </div>

        {/* Heading */}
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight max-w-4xl leading-[1.15] bg-gradient-to-b from-white via-zinc-100 to-zinc-500 bg-clip-text text-transparent mb-6">
          The Next Generation of <br />
          <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-emerald-400 bg-clip-text text-transparent">
            Automated Interviews
          </span>
        </h1>

        {/* Description */}
        <p className="text-zinc-400 text-lg md:text-xl max-w-2xl leading-relaxed mb-10">
          Conduct smart, real-time voice assessments with our Conversational AI. Gather deep insights, resume matching scores, and complete proctored recordings in minutes.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 items-center mb-16">
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 hover:scale-[1.02] active:scale-[0.98] rounded-xl font-semibold transition-all shadow-xl shadow-violet-600/20"
          >
            Schedule Interview
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-4 bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 rounded-xl font-semibold transition-all"
          >
            Admin Dashboard
          </Link>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl text-left mt-8">
          <div className="p-6 bg-zinc-950/80 border border-zinc-900 rounded-2xl">
            <div className="w-10 h-10 rounded-lg bg-violet-600/10 flex items-center justify-center text-violet-400 mb-4 font-bold">
              ⚡
            </div>
            <h3 className="text-lg font-bold mb-2">Ultra-low Latency</h3>
            <p className="text-zinc-500 text-sm leading-relaxed">
              Experience seamless conversational flows with audio responses under 1 second using OpenAI's state-of-the-art Realtime voice model.
            </p>
          </div>
          
          <div className="p-6 bg-zinc-950/80 border border-zinc-900 rounded-2xl">
            <div className="w-10 h-10 rounded-lg bg-indigo-600/10 flex items-center justify-center text-indigo-400 mb-4 font-bold">
              🛡️
            </div>
            <h3 className="text-lg font-bold mb-2">Anti-Cheat Proctoring</h3>
            <p className="text-zinc-500 text-sm leading-relaxed">
              Ensure candidate transparency with real-time browser focus tracking, webcam captures, and continuous screen sharing monitoring.
            </p>
          </div>

          <div className="p-6 bg-zinc-950/80 border border-zinc-900 rounded-2xl">
            <div className="w-10 h-10 rounded-lg bg-emerald-600/10 flex items-center justify-center text-emerald-400 mb-4 font-bold">
              📊
            </div>
            <h3 className="text-lg font-bold mb-2">Detailed AI Analytics</h3>
            <p className="text-zinc-500 text-sm leading-relaxed">
              Admins get access to complete playback records, detailed transcripts, and automated grading reports analyzing key strengths and weaknesses.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full py-8 text-center text-xs text-zinc-600 border-t border-zinc-950">
        © 2026 AI Interviewer Bot. Designed with premium aesthetics.
      </footer>
    </div>
  )
}
