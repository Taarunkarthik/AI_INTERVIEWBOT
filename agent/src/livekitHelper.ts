import { LiveKitServer, EgressRequest } from '@livekit/server-sdk'

export function createLivekitServer(url: string, apiKey: string, apiSecret: string) {
  return new LiveKitServer(url, apiKey, apiSecret)
}

export async function startRecordingEgress(livekit: LiveKitServer, roomName: string, outputUrl: string) {
  const req: EgressRequest = {
    roomName,
    output: { singleFile: { format: 'mp4', filepath: outputUrl } },
  }
  return livekit.startEgress(req)
}

export async function startRecordingWithRetries(livekit: LiveKitServer, roomName: string, outputUrl: string, retries = 3, delayMs = 1000) {
  let attempt = 0
  while (true) {
    try {
      return await startRecordingEgress(livekit, roomName, outputUrl)
    } catch (err) {
      attempt++
      if (attempt > retries) throw err
      const backoff = delayMs * Math.pow(2, attempt - 1)
      await new Promise((r) => setTimeout(r, backoff))
    }
  }
}
