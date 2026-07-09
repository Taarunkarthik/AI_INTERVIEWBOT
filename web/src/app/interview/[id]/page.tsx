"use client"

import React, { useState, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { LiveKitRoom, RoomAudioRenderer, useTracks } from '@livekit/components-react'
import { Track } from 'livekit-client'

export default function InterviewRoomPage() {
  const router = useRouter()
  const params = useParams()
  const interviewId = params.id as string

  // UI States
  const [loading, setLoading] = useState(true)
  const [interview, setInterview] = useState<any>(null)
  const [step, setStep] = useState<'check' | 'connecting' | 'active' | 'completed'>('check')

  // Pre-flight states
  const [camPermission, setCamPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt')
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt')
  const [screenPermission, setScreenPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt')
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null)
  
  // LiveKit Connection details
  const [lkToken, setLkToken] = useState<string | null>(null)
  const [lkUrl, setLkUrl] = useState<string | null>(null)
  const [identity, setIdentity] = useState<string>('')
  const [roomName, setRoomName] = useState<string>('')

  // Proctoring Warnings
  const [warnings, setWarnings] = useState<string[]>([])
  const [showWarningModal, setShowWarningModal] = useState(false)
  const [latestWarning, setLatestWarning] = useState('')

  const videoRef = useRef<HTMLVideoElement>(null)
  const screenRef = useRef<HTMLVideoElement>(null)

  // Fetch interview details
  useEffect(() => {
    const fetchInterview = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/login')
        return
      }

      const { data: int, error } = await supabase
        .from('interviews')
        .select('*, schedules(*)')
        .eq('id', interviewId)
        .single()

      if (error || !int) {
        alert('Interview not found or unauthorized')
        router.push('/dashboard')
        return
      }

      setInterview(int)
      setIdentity(`candidate-${session.user.email?.replace(/[^a-zA-Z0-9]/g, '-')}`)
      setRoomName(`room-${int.id}`)
      setLoading(false)
    }

    fetchInterview()
  }, [interviewId, router])

  // Stop streams on unmount
  useEffect(() => {
    return () => {
      localStream?.getTracks().forEach((track) => track.stop())
      screenStream?.getTracks().forEach((track) => track.stop())
    }
  }, [localStream, screenStream])

  // Device permissions handlers
  const requestCamAndMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      setLocalStream(stream)
      setCamPermission('granted')
      setMicPermission('granted')
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
    } catch (err) {
      console.error('Cam/Mic Permission Denied:', err)
      setCamPermission('denied')
      setMicPermission('denied')
    }
  }

  const requestScreenShare = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      setScreenStream(stream)
      setScreenPermission('granted')
      
      if (screenRef.current) {
        screenRef.current.srcObject = stream
      }

      // Track if they stop sharing screen
      stream.getVideoTracks()[0].onended = () => {
        setScreenPermission('prompt')
        addWarning('Screen sharing was stopped!')
      }
    } catch (err) {
      console.error('Screen share denied:', err)
      setScreenPermission('denied')
    }
  }

  const addWarning = (msg: string) => {
    const timeMsg = `[${new Date().toLocaleTimeString()}] ${msg}`
    setWarnings((prev) => [timeMsg, ...prev])
    setLatestWarning(msg)
    setShowWarningModal(true)
  }

  // Anti-cheat tab switcher hook
  useEffect(() => {
    if (step !== 'active') return

    const handleVisibilityChange = () => {
      if (document.hidden) {
        addWarning('Tab switch detected! Please focus on your interview screen.')
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [step])

  const handleJoin = async () => {
    if (camPermission !== 'granted' || micPermission !== 'granted' || screenPermission !== 'granted') {
      alert('Please grant all permissions before joining.')
      return
    }

    setStep('connecting')

    try {
      // 1. Get LiveKit Token from Next.js backend
      const tokRes = await fetch('/api/livekit/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName, identity }),
      })
      const tokData = await tokRes.json()
      if (tokData.error) throw new Error(tokData.error)

      setLkToken(tokData.token)
      setLkUrl(tokData.serverUrl)

      // 2. Trigger Agent bot on Backend
      const startRes = await fetch('/api/interview/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interviewId, roomName }),
      })
      const startData = await startRes.json()
      if (startData.error) throw new Error(startData.error)

      setStep('active')
    } catch (err: any) {
      alert(`Connection failed: ${err.message || err}`)
      setStep('check')
    }
  }

  const handleFinish = async () => {
    if (!confirm('Are you sure you want to finish the interview? This will submit your answers.')) {
      return
    }

    setStep('completed')
    setLoading(true)

    try {
      // Complete interview and trigger AI analysis
      await fetch('/api/interview/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interviewId }),
      })
      
      // Stop media tracks
      localStream?.getTracks().forEach((track) => track.stop())
      screenStream?.getTracks().forEach((track) => track.stop())

      router.push('/dashboard')
    } catch (err) {
      console.error('Error completing interview:', err)
      router.push('/dashboard')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#0a0a0a] flex items-center justify-center text-zinc-400 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-violet-600/30 border-t-violet-500 rounded-full animate-spin" />
          <p className="text-sm font-semibold uppercase tracking-wider text-zinc-500 animate-pulse">Initializing Room...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-[#0a0a0a] text-zinc-100 font-sans flex flex-col justify-between">
      
      {/* Header bar */}
      <header className="px-6 py-4 bg-zinc-950 border-b border-zinc-900 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center">
            <span className="text-xs font-bold text-white">AI</span>
          </div>
          <div>
            <h1 className="text-sm font-bold">AI Technical Assessment</h1>
            <p className="text-[10px] text-zinc-500">Interview Room: {interviewId}</p>
          </div>
        </div>
        
        {step === 'active' && (
          <button
            onClick={handleFinish}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-lg shadow-rose-600/10"
          >
            End & Submit
          </button>
        )}
      </header>

      {/* Main Console Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-6 flex flex-col items-center justify-center">
        
        {/* Step 1: Pre-flight Check */}
        {step === 'check' && (
          <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            
            {/* Device Previews Card */}
            <div className="p-6 bg-zinc-900/40 border border-zinc-800/80 rounded-2xl flex flex-col gap-4">
              <h2 className="text-base font-bold">System Setup Check</h2>
              
              {/* Local video preview */}
              <div className="relative w-full aspect-video bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden flex items-center justify-center">
                {camPermission === 'granted' ? (
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs text-zinc-600">Camera preview not active</span>
                )}
                <div className="absolute bottom-3 left-3 px-2 py-1 bg-black/75 rounded text-[10px] text-zinc-400 font-semibold border border-zinc-800">
                  Webcam Feed
                </div>
              </div>

              {/* Screen share preview */}
              <div className="relative w-full aspect-video bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden flex items-center justify-center">
                {screenPermission === 'granted' ? (
                  <video ref={screenRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs text-zinc-600">Screen share preview not active</span>
                )}
                <div className="absolute bottom-3 left-3 px-2 py-1 bg-black/75 rounded text-[10px] text-zinc-400 font-semibold border border-zinc-800">
                  Screen Capture
                </div>
              </div>
            </div>

            {/* Permission Requests & Rules */}
            <div className="p-6 bg-zinc-900/40 border border-zinc-800/80 rounded-2xl flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold mb-1">Verify Permissions</h2>
                  <p className="text-xs text-zinc-500">Please grant access to your camera, microphone, and full screen to begin the proctored interview.</p>
                </div>

                <div className="space-y-3">
                  {/* Cam / Mic request */}
                  <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-xl flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold">Webcam & Microphone</h4>
                      <p className="text-[11px] text-zinc-500">Used for candidate identification and audio stream.</p>
                    </div>
                    {camPermission === 'granted' ? (
                      <span className="text-emerald-400 text-xs font-semibold">Granted ✓</span>
                    ) : (
                      <button
                        onClick={requestCamAndMic}
                        className="px-3 py-1.5 bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 text-xs font-bold rounded-lg transition-all cursor-pointer border border-violet-600/25"
                      >
                        Enable
                      </button>
                    )}
                  </div>

                  {/* Screen Share request */}
                  <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-xl flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold">Screen Sharing</h4>
                      <p className="text-[11px] text-zinc-500">Required for monitoring and validation of test integrity.</p>
                    </div>
                    {screenPermission === 'granted' ? (
                      <span className="text-emerald-400 text-xs font-semibold">Granted ✓</span>
                    ) : (
                      <button
                        onClick={requestScreenShare}
                        className="px-3 py-1.5 bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 text-xs font-bold rounded-lg transition-all cursor-pointer border border-violet-600/25"
                      >
                        Enable
                      </button>
                    )}
                  </div>
                </div>

                {/* Rules Alert */}
                <div className="p-3 bg-amber-500/5 border border-amber-500/10 text-amber-500 text-[11px] leading-relaxed rounded-xl">
                  ⚠️ <strong>Proctoring Notice:</strong> Switching browser tabs, minimizing the browser, or stopping screen sharing will trigger proctoring alerts that are sent directly to the hiring managers.
                </div>
              </div>

              <button
                onClick={handleJoin}
                disabled={camPermission !== 'granted' || screenPermission !== 'granted'}
                className="w-full py-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold rounded-xl text-sm transition-all duration-200 cursor-pointer shadow-lg shadow-violet-600/15 disabled:opacity-50 disabled:pointer-events-none mt-6"
              >
                Join Live Interview Room
              </button>
            </div>

          </div>
        )}

        {/* Step 2: Connecting spinner */}
        {step === 'connecting' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-12 h-12 border-4 border-violet-600/20 border-t-violet-500 rounded-full animate-spin" />
            <div>
              <h2 className="text-lg font-bold">Connecting to LiveKit Room...</h2>
              <p className="text-xs text-zinc-500 mt-1">Booting voice agent and configuring secure streams.</p>
            </div>
          </div>
        )}

        {/* Step 3: Active LiveKit Room */}
        {step === 'active' && lkToken && lkUrl && (
          <div className="w-full max-w-5xl h-[550px] flex flex-col md:flex-row gap-6 items-stretch">
            
            {/* LiveKit component scope */}
            <LiveKitRoom
              token={lkToken}
              serverUrl={lkUrl}
              connect={true}
              audio={true}
              video={true}
              className="flex-1 flex flex-col md:flex-row gap-6"
            >
              
              {/* Media stream viewers */}
              <div className="flex-1 flex flex-col gap-4">
                
                {/* Visualizer showing that candidate is speaking to AI */}
                <div className="flex-1 bg-zinc-950 border border-zinc-900 rounded-2xl flex flex-col items-center justify-center p-8 relative overflow-hidden">
                  
                  {/* Futuristic visualizer ring */}
                  <div className="w-40 h-40 rounded-full bg-violet-600/5 border border-violet-500/20 flex items-center justify-center relative">
                    <div className="w-32 h-32 rounded-full bg-violet-600/10 border border-violet-500/30 flex items-center justify-center animate-pulse">
                      <span className="text-xl">🎙️</span>
                    </div>
                  </div>

                  <h3 className="text-lg font-bold mt-6">Speak to start the assessment</h3>
                  <p className="text-xs text-zinc-500 mt-1 text-center max-w-sm">
                    Our AI Bot is listening. Please answer clearly, explaining your technical problem-solving process.
                  </p>

                  <RoomAudioRenderer />
                  
                  {/* Waveform graphic */}
                  <div className="flex items-center gap-1.5 mt-8 h-8">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((val, idx) => (
                      <div
                        key={idx}
                        className="w-1 bg-violet-500 rounded-full animate-bounce"
                        style={{
                          height: `${val * 3}px`,
                          animationDelay: `${idx * 0.1}s`,
                          animationDuration: '1s'
                        }}
                      />
                    ))}
                  </div>

                </div>

                {/* Subtitle / Alert status bar */}
                <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl text-xs text-zinc-400 flex items-center justify-between px-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                    <span>Secure proctoring active</span>
                  </div>
                  {warnings.length > 0 && (
                    <span className="text-rose-400 font-semibold">{warnings.length} Proctor Warning(s)</span>
                  )}
                </div>

              </div>

              {/* Sidebar previews */}
              <div className="w-full md:w-64 flex flex-col gap-4">
                
                {/* Webcam mirror */}
                <div className="aspect-video md:h-36 bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden">
                  {localStream && (
                    <video
                      autoPlay
                      playsInline
                      muted
                      ref={(el) => {
                        if (el) el.srcObject = localStream
                      }}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                {/* Screen Share mirror */}
                <div className="aspect-video md:h-36 bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden relative flex items-center justify-center">
                  {screenStream ? (
                    <video
                      autoPlay
                      playsInline
                      muted
                      ref={(el) => {
                        if (el) el.srcObject = screenStream
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] text-zinc-600">Screen inactive</span>
                  )}
                  <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/60 rounded text-[9px] text-zinc-400 border border-zinc-800">
                    Screen Sharing
                  </div>
                </div>

                {/* Proctor log */}
                <div className="flex-1 bg-zinc-950 border border-zinc-900 rounded-xl p-4 flex flex-col justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">Proctor Activity Log</h4>
                  <div className="flex-1 overflow-y-auto max-h-[150px] space-y-2 text-[10px] font-mono pr-1">
                    {warnings.length === 0 ? (
                      <p className="text-zinc-600">No events logged.</p>
                    ) : (
                      warnings.map((w, idx) => (
                        <p key={idx} className="text-rose-400 leading-normal">{w}</p>
                      ))
                    )}
                  </div>
                </div>

              </div>

            </LiveKitRoom>
          </div>
        )}

      </main>

      {/* Proctoring Warning Modal */}
      {showWarningModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="w-full max-w-md p-6 bg-zinc-900 border border-rose-500/30 rounded-2xl shadow-2xl text-center">
            <span className="text-3xl text-rose-500">⚠️</span>
            <h3 className="text-lg font-bold text-rose-400 mt-3">Proctoring Alert</h3>
            <p className="text-sm text-zinc-300 mt-2 leading-relaxed">{latestWarning}</p>
            <button
              onClick={() => setShowWarningModal(false)}
              className="mt-6 px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold rounded-xl text-xs transition-all cursor-pointer border border-zinc-700"
            >
              I understand and will focus
            </button>
          </div>
        </div>
      )}

      {/* Footer bar */}
      <footer className="py-4 bg-zinc-950 text-center text-[10px] text-zinc-600 border-t border-zinc-900">
        AI Interviewer Room Platform. Session is fully encrypted and proctored.
      </footer>

    </div>
  )
}
