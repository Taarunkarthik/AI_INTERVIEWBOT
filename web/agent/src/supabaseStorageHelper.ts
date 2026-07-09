import type { SupabaseClient } from '@supabase/supabase-js'
import fs from 'fs'

export async function uploadRecordingToSupabase(supabase: SupabaseClient, bucket: string, localPath: string, destPath: string) {
  if (!fs.existsSync(localPath)) {
    throw new Error(`Local file not found: ${localPath}`)
  }

  const file = fs.readFileSync(localPath)

  const { data, error } = await supabase.storage.from(bucket).upload(destPath, file, {
    contentType: 'video/mp4',
    upsert: true,
  })

  if (error) throw error
  return data
}

// Download a remote file (HTTP/S) and upload to Supabase Storage
export async function downloadAndUpload(supabase: SupabaseClient, bucket: string, remoteUrl: string, destPath: string) {
  // Use global fetch (Node 18+) — ensure your runtime supports it.
  const res = await fetch(remoteUrl)
  if (!res.ok) throw new Error(`Failed to download ${remoteUrl}: ${res.status}`)
  const arrayBuffer = await res.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const { data, error } = await supabase.storage.from(bucket).upload(destPath, buffer, {
    contentType: 'video/mp4',
    upsert: true,
  })

  if (error) throw error
  return data
}
