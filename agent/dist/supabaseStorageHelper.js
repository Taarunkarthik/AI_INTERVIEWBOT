"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadRecordingToSupabase = uploadRecordingToSupabase;
exports.downloadAndUpload = downloadAndUpload;
const fs_1 = __importDefault(require("fs"));
async function uploadRecordingToSupabase(supabase, bucket, localPath, destPath) {
    if (!fs_1.default.existsSync(localPath)) {
        throw new Error(`Local file not found: ${localPath}`);
    }
    const file = fs_1.default.readFileSync(localPath);
    const { data, error } = await supabase.storage.from(bucket).upload(destPath, file, {
        contentType: 'video/mp4',
        upsert: true,
    });
    if (error)
        throw error;
    return data;
}
// Download a remote file (HTTP/S) and upload to Supabase Storage
async function downloadAndUpload(supabase, bucket, remoteUrl, destPath) {
    // Use global fetch (Node 18+) — ensure your runtime supports it.
    const res = await fetch(remoteUrl);
    if (!res.ok)
        throw new Error(`Failed to download ${remoteUrl}: ${res.status}`);
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const { data, error } = await supabase.storage.from(bucket).upload(destPath, buffer, {
        contentType: 'video/mp4',
        upsert: true,
    });
    if (error)
        throw error;
    return data;
}
