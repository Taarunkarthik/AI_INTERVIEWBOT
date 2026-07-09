import WebSocket, { type RawData } from 'ws'

export type RealtimeAudioFormat = {
  type: 'audio/pcm'
  rate: number
}

export type RealtimeSessionAudioInput = {
  format: RealtimeAudioFormat
  transcription?: {
    model: string
  } | null
  noise_reduction?: {
    type: 'near_field' | 'far_field'
  } | null
  turn_detection?: {
    type: 'server_vad'
    threshold?: number
    prefix_padding_ms?: number
    silence_duration_ms?: number
    idle_timeout_ms?: number | null
    create_response?: boolean
    interrupt_response?: boolean
  } | null
}

export type RealtimeSessionAudioOutput = {
  format: RealtimeAudioFormat
  voice?: string
  speed?: number
}

export type RealtimeSessionOptions = {
  model?: string
  instructions?: string
  safetyIdentifier?: string
  voice?: string
  speed?: number
  enableTranscription?: boolean
  useServerVad?: boolean
}

type PendingEvent = Record<string, unknown>

export class OpenAIRealtime {
  protected ws: WebSocket | null = null
  protected readonly apiKey: string
  protected readonly model: string
  protected readonly instructions?: string
  protected readonly safetyIdentifier?: string
  protected readonly voice: string
  protected readonly speed: number
  protected readonly enableTranscription: boolean
  protected readonly useServerVad: boolean
  private readonly pendingEvents: PendingEvent[] = []

  constructor(apiKey: string, options: RealtimeSessionOptions = {}) {
    this.apiKey = apiKey
    this.model = options.model || 'gpt-realtime-2'
    this.instructions = options.instructions
    this.safetyIdentifier = options.safetyIdentifier
    this.voice = options.voice || 'marin'
    this.speed = options.speed ?? 1
    this.enableTranscription = options.enableTranscription ?? true
    this.useServerVad = options.useServerVad ?? true
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }

    const url = `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(this.model)}`
    this.ws = new WebSocket(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        ...(this.safetyIdentifier ? { 'OpenAI-Safety-Identifier': this.safetyIdentifier } : {}),
      },
    })

    this.ws.on('open', () => {
      console.log('Connected to OpenAI Realtime')
      this.sendSessionUpdate()
      this.flushPendingEvents()
    })

    this.ws.on('message', (data: RawData) => {
      const message = this.parseMessage(data)
      if (!message) return

      if (message.type === 'error') {
        console.error('[OpenAIRealtime] server error', message.error ?? message)
      }

      this.onServerEvent(message)
    })

    this.ws.on('close', () => {
      console.log('OpenAI Realtime closed')
    })

    this.ws.on('error', (err: Error) => {
      console.error('OpenAI WS error', err)
    })
  }

  sendAudioChunk(pcmChunk: Buffer) {
    this.sendAudioBase64(pcmChunk.toString('base64'))
  }

  sendAudioBase64(b64: string) {
    this.sendEvent({ type: 'input_audio_buffer.append', audio: b64 })
  }

  commitInputAudio() {
    this.sendEvent({ type: 'input_audio_buffer.commit' })
  }

  clearInputAudio() {
    this.sendEvent({ type: 'input_audio_buffer.clear' })
  }

  requestResponse() {
    this.sendEvent({ type: 'response.create' })
  }

  close() {
    this.ws?.close()
    this.ws = null
    this.pendingEvents.length = 0
  }

  protected onServerEvent(_event: Record<string, unknown>) {
    // Subclasses can consume server events.
  }

  protected sendEvent(event: PendingEvent) {
    const payload = JSON.stringify(event)
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(payload)
      return
    }

    this.pendingEvents.push(event)
  }

  private sendSessionUpdate() {
    const session: Record<string, unknown> = {
      type: 'realtime',
      audio: {
        input: {
          format: {
            type: 'audio/pcm',
            rate: 24000,
          },
          transcription: this.enableTranscription ? { model: 'gpt-realtime-whisper' } : null,
          noise_reduction: { type: 'near_field' },
          turn_detection: this.useServerVad
            ? {
                type: 'server_vad',
                threshold: 0.5,
                prefix_padding_ms: 300,
                silence_duration_ms: 200,
                idle_timeout_ms: null,
                create_response: true,
                interrupt_response: true,
              }
            : null,
        },
        output: {
          format: {
            type: 'audio/pcm',
            rate: 24000,
          },
          voice: this.voice,
          speed: this.speed,
        },
      },
      output_modalities: ['audio'],
      max_output_tokens: 'inf',
    }

    if (this.instructions) {
      session.instructions = this.instructions
    }

    this.sendEvent({
      type: 'session.update',
      session,
    })
  }

  private flushPendingEvents() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.pendingEvents.length === 0) {
      return
    }

    const queued = [...this.pendingEvents]
    this.pendingEvents.length = 0
    for (const event of queued) {
      this.ws.send(JSON.stringify(event))
    }
  }

  private parseMessage(data: RawData): Record<string, unknown> | null {
    const text = typeof data === 'string' ? data : data.toString()
    try {
      return JSON.parse(text) as Record<string, unknown>
    } catch (err) {
      console.warn('[OpenAIRealtime] could not parse message', String(err))
      return null
    }
  }
}