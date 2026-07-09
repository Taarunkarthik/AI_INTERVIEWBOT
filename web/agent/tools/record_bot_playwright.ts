/**
 * Playwright-based scaffolding for a headless bot that joins a LiveKit room,
 * subscribes to remote audio tracks, records audio chunks via MediaRecorder,
 * and POSTs base64-encoded chunks to the agent `/relay/audio` endpoint.
 *
 * NOTE: This is a convenience script scaffold. It requires a browser environment
 * and valid LiveKit token and room values. Adjust to your needs.
 */

import { chromium } from 'playwright'

async function run() {
  const AGENT_RELAY = process.env.AGENT_RELAY_URL || 'http://localhost:4000/relay/audio'
  const LIVEKIT_URL = process.env.LIVEKIT_URL
  const LIVEKIT_TOKEN = process.env.LIVEKIT_TOKEN
  const ROOM = process.env.LIVEKIT_ROOM
  const INTERVIEW_ID = process.env.INTERVIEW_ID || 'test-interview'

  if (!LIVEKIT_URL || !LIVEKIT_TOKEN || !ROOM) {
    console.error('Set LIVEKIT_URL, LIVEKIT_TOKEN and LIVEKIT_ROOM in env')
    process.exit(1)
  }

  const browser = await chromium.launch({ headless: true })
  const ctx = await browser.newContext()
  const page = await ctx.newPage()

  // Expose a helper to POST audio chunks to the agent
  await page.exposeFunction('postAudioChunk', async (b64: string) => {
    await fetch(AGENT_RELAY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interview_id: INTERVIEW_ID, audio_b64: b64 }),
    })
  })

  // Minimal client HTML to join LiveKit via the browser SDK and record remote audio
  const clientHtml = `
  <!doctype html>
  <html>
  <body>
  <script type="module">
    import { connect } from 'https://cdn.jsdelivr.net/npm/livekit-client@latest/dist/esm/index.js'

    (async () => {
      const url = '${LIVEKIT_URL}'
      const token = '${LIVEKIT_TOKEN}'
      const room = await connect(url, token)

      room.on('trackPublished', (publication, participant) => {
        if (publication.track && publication.track.kind === 'audio') {
          const track = publication.track
          const el = document.createElement('audio')
          el.autoplay = true
          track.attach(el)

          // capture audio from the element using MediaStream capture
          const stream = (el as any).captureStream ? el.captureStream() : null
          if (stream) {
            const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
            recorder.ondataavailable = async (ev) => {
              if (!ev.data || ev.data.size === 0) return
              const arrayBuffer = await ev.data.arrayBuffer()
              const b64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
              // @ts-ignore
              window.postAudioChunk(b64)
            }
            recorder.start(1000) // send chunk every second
          }
        }
      })

      // Also subscribe to already-published tracks
      for (const p of room.participants.values()) {
        for (const pub of p.audioTracks.values()) {
          if (pub.track) {
            const el = document.createElement('audio')
            el.autoplay = true
            pub.track.attach(el)
            const stream = (el as any).captureStream ? el.captureStream() : null
            if (stream) {
              const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
              recorder.ondataavailable = async (ev) => {
                if (!ev.data || ev.data.size === 0) return
                const arrayBuffer = await ev.data.arrayBuffer()
                const b64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
                // @ts-ignore
                window.postAudioChunk(b64)
              }
              recorder.start(1000)
            }
          }
        }
      }
    })()
  </script>
  </body>
  </html>
  `

  await page.setContent(clientHtml)

  console.log('Bot joined room and started capturing audio... press Ctrl+C to stop')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
