import { EgressClient, RoomCompositeEgressRequest, EncodedFileOutput, EncodedFileType } from 'livekit-server-sdk'

export function createLivekitServer(url: string, apiKey: string, apiSecret: string) {
  return new EgressClient(url, apiKey, apiSecret)
}

export async function startRecordingEgress(livekit: EgressClient, roomName: string, outputUrl: string) {
  const output = new EncodedFileOutput({
    filepath: outputUrl,
    fileType: EncodedFileType.MP4,
  });
  return livekit.startRoomCompositeEgress(roomName, output)
}

export async function startRecordingWithRetries(livekit: EgressClient, roomName: string, outputUrl: string, retries = 3, delayMs = 1000) {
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
