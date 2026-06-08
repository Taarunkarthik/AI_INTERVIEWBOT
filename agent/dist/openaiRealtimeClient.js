"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OpenAIRealtimeClient = void 0;
const ws_1 = __importDefault(require("ws"));
class OpenAIRealtimeClient {
    constructor(apiKey, interviewId, buffer) {
        this.ws = null;
        this.heartbeatTimer = null;
        this.apiKey = apiKey;
        this.interviewId = interviewId;
        this.buffer = buffer;
    }
    connect() {
        const url = `wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview`;
        this.ws = new ws_1.default(url, { headers: { Authorization: `Bearer ${this.apiKey}` } });
        this.ws.on('open', () => {
            console.log(`[OpenAIRealtime:${this.interviewId}] connected`);
            // send an initial hello/identify frame (non-standard placeholder)
            try {
                this.ws?.send(JSON.stringify({ type: 'session.start', interview_id: this.interviewId }));
            }
            catch (e) {
                /* ignore */
            }
            // start heartbeat
            this.startHeartbeat();
        });
        this.ws.on('message', (data) => {
            try {
                const msg = typeof data === 'string' ? JSON.parse(data) : JSON.parse(data.toString());
                // Heuristic: if the message contains a transcript or text field, push to buffer
                const text = msg?.text ?? msg?.transcript ?? msg?.response?.output ?? null;
                if (text) {
                    this.buffer.push({ speaker: 'agent', text: String(text) });
                }
            }
            catch (err) {
                console.warn('[OpenAIRealtime] could not parse message', String(err));
            }
        });
        this.ws.on('close', () => console.log(`[OpenAIRealtime:${this.interviewId}] closed`));
        this.ws.on('error', (err) => console.error('[OpenAIRealtime] ws error', err));
    }
    sendAudioBase64(b64) {
        if (!this.ws || this.ws.readyState !== ws_1.default.OPEN)
            return;
        // This is a pragmatic, non-spec message format: servers should translate into appropriate frames.
        const msg = { type: 'input_audio_buffer.append', audio: b64 };
        this.ws.send(JSON.stringify(msg));
    }
    close() {
        this.stopHeartbeat();
        this.ws?.close();
    }
    startHeartbeat() {
        if (this.heartbeatTimer)
            return;
        this.heartbeatTimer = setInterval(() => {
            try {
                this.ws?.send(JSON.stringify({ type: 'ping' }));
            }
            catch (e) {
                // ignore
            }
        }, 20000);
    }
    stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    }
}
exports.OpenAIRealtimeClient = OpenAIRealtimeClient;
