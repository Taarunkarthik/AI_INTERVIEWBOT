"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLivekitServer = createLivekitServer;
exports.startRecordingEgress = startRecordingEgress;
exports.startRecordingWithRetries = startRecordingWithRetries;
const server_sdk_1 = require("@livekit/server-sdk");
function createLivekitServer(url, apiKey, apiSecret) {
    return new server_sdk_1.LiveKitServer(url, apiKey, apiSecret);
}
async function startRecordingEgress(livekit, roomName, outputUrl) {
    const req = {
        roomName,
        output: { singleFile: { format: 'mp4', filepath: outputUrl } },
    };
    return livekit.startEgress(req);
}
async function startRecordingWithRetries(livekit, roomName, outputUrl, retries = 3, delayMs = 1000) {
    let attempt = 0;
    while (true) {
        try {
            return await startRecordingEgress(livekit, roomName, outputUrl);
        }
        catch (err) {
            attempt++;
            if (attempt > retries)
                throw err;
            const backoff = delayMs * Math.pow(2, attempt - 1);
            await new Promise((r) => setTimeout(r, backoff));
        }
    }
}
