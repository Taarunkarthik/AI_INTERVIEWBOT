"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OpenAIRealtime = exports.TranscriptBuffer = void 0;
require("dotenv/config");
const http_1 = __importDefault(require("http"));
const livekit_server_sdk_1 = require("livekit-server-sdk");
const supabase_js_1 = require("@supabase/supabase-js");
const openaiHelper_1 = require("./openaiHelper");
const transcriptBuffer_1 = require("./transcriptBuffer");
Object.defineProperty(exports, "TranscriptBuffer", { enumerable: true, get: function () { return transcriptBuffer_1.TranscriptBuffer; } });
const openaiRealtime_1 = require("./openaiRealtime");
Object.defineProperty(exports, "OpenAIRealtime", { enumerable: true, get: function () { return openaiRealtime_1.OpenAIRealtime; } });
const livekitHelper_1 = require("./livekitHelper");
const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY, AGENT_PORT, } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
}
const supabase = (0, supabase_js_1.createClient)(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const openai = (0, openaiHelper_1.createOpenAI)(OPENAI_API_KEY);
const livekit = (LIVEKIT_API_KEY && LIVEKIT_API_SECRET && LIVEKIT_URL)
    ? (0, livekitHelper_1.createLivekitServer)(LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
    : null;
const livekitWebhookReceiver = (LIVEKIT_API_KEY && LIVEKIT_API_SECRET)
    ? new livekit_server_sdk_1.WebhookReceiver(LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
    : null;
const PORT = Number(AGENT_PORT || 4000);
const AGENT_API_KEY = process.env.AGENT_API_KEY || '';
async function handleJobStart(payload) {
    const { roomName, interview_id } = payload;
    console.log('Received job to start processing room:', roomName, 'interview:', interview_id);
    if (!livekit) {
        console.warn('LiveKit not configured — cannot start egress');
        // Update Supabase row to indicate failure
        if (interview_id) {
            await supabase
                .from('admin_results')
                .update({ video_url: null })
                .eq('interview_id', interview_id);
        }
        return { status: 'livekit-not-configured' };
    }
    // Build an output filepath placeholder — production: use S3/Supabase upload config
    const outputFile = `recordings/${interview_id || roomName}-${Date.now()}.mp4`;
    try {
        // use retry wrapper for egress start
        const { startRecordingWithRetries } = await Promise.resolve().then(() => __importStar(require('./livekitHelper')));
        const egressResp = await startRecordingWithRetries(livekit, roomName, outputFile, 3, 1000);
        // Save egress info to Supabase for later retrieval
        if (interview_id) {
            await supabase
                .from('admin_results')
                .update({ video_url: `livekit://egress/${egressResp?.egressId ?? 'unknown'}` })
                .eq('interview_id', interview_id);
        }
        // After egress finishes, the agent should upload to Supabase Storage and update the row with a public URL.
        // Here we create a background task to poll/handle completion events (placeholder).
        (async () => {
            try {
                // Placeholder: wait for egress to complete and assume a local file path becomes available at `outputFile`
                // In production, subscribe to LiveKit webhooks or SDK events instead of sleeping.
                await new Promise((r) => setTimeout(r, 3000));
                // Attempt to upload local file to Supabase storage bucket `recordings`
                const { uploadRecordingToSupabase } = await Promise.resolve().then(() => __importStar(require('./supabaseStorageHelper')));
                try {
                    const destPath = `recordings/${interview_id || roomName}-${Date.now()}.mp4`;
                    const upload = await uploadRecordingToSupabase(supabase, 'recordings', outputFile, destPath);
                    const publicUrl = await supabase.storage.from('recordings').getPublicUrl(destPath);
                    if (interview_id) {
                        await supabase.from('admin_results').update({ video_url: publicUrl.data.publicUrl }).eq('interview_id', interview_id);
                    }
                }
                catch (upErr) {
                    console.warn('Upload to Supabase failed (placeholder):', upErr);
                }
            }
            catch (bgErr) {
                console.error('Background egress handler failed', bgErr);
            }
        })();
        return { status: 'started', egress: egressResp };
    }
    catch (err) {
        console.error('Failed to start egress:', err);
        if (interview_id) {
            await supabase
                .from('admin_results')
                .update({ video_url: null })
                .eq('interview_id', interview_id);
        }
        return { status: 'error', error: String(err) };
    }
}
function checkAuth(req) {
    if (!AGENT_API_KEY)
        return true; // no auth configured
    const h = req.headers['x-agent-key'] || req.headers['authorization'];
    if (!h)
        return false;
    const val = Array.isArray(h) ? h[0] : String(h);
    if (val.startsWith('Bearer '))
        return val.slice(7) === AGENT_API_KEY;
    return val === AGENT_API_KEY;
}
// Maintain transcript buffers per interview
const buffers = new Map();
const realtimeClients = new Map();
const server = http_1.default.createServer(async (req, res) => {
    // Route: start job
    if (req.method === 'POST' && req.url === '/jobs/start') {
        if (!checkAuth(req)) {
            res.writeHead(401);
            res.end(JSON.stringify({ error: 'unauthorized' }));
            return;
        }
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
            try {
                const payload = JSON.parse(body || '{}');
                const result = await handleJobStart(payload);
                // Create a transcript buffer for this interview
                if (payload.interview_id && !buffers.has(payload.interview_id)) {
                    const { TranscriptBuffer } = await Promise.resolve().then(() => __importStar(require('./transcriptBuffer')));
                    buffers.set(payload.interview_id, new TranscriptBuffer(supabase, payload.interview_id));
                }
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify(result));
            }
            catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: String(err) }));
            }
        });
        return;
    }
    // Route: LiveKit webhook (egress completion)
    if (req.method === 'POST' && req.url === '/webhooks/livekit') {
        if (!livekitWebhookReceiver) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'LiveKit webhook verification is not configured' }));
            return;
        }
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
            try {
                const authorization = Array.isArray(req.headers.authorization)
                    ? req.headers.authorization[0]
                    : req.headers.authorization;
                await livekitWebhookReceiver.receive(body, authorization);
                const payload = JSON.parse(body || '{}');
                // Try to find a public/remote URL in the webhook payload
                function findUrl(obj) {
                    if (!obj)
                        return null;
                    if (typeof obj === 'string' && (obj.startsWith('http') || obj.startsWith('s3://') || obj.startsWith('livekit://')))
                        return obj;
                    if (Array.isArray(obj)) {
                        for (const v of obj) {
                            const found = findUrl(v);
                            if (found)
                                return found;
                        }
                    }
                    if (typeof obj === 'object') {
                        for (const k of Object.keys(obj)) {
                            const found = findUrl(obj[k]);
                            if (found)
                                return found;
                        }
                    }
                    return null;
                }
                const remoteUrl = findUrl(payload);
                const interviewId = payload?.metadata?.interview_id || payload?.room || payload?.egress?.roomName || null;
                if (remoteUrl) {
                    try {
                        const { downloadAndUpload } = await Promise.resolve().then(() => __importStar(require('./supabaseStorageHelper')));
                        const destPath = `recordings/${interviewId || 'unknown'}-${Date.now()}.mp4`;
                        await downloadAndUpload(supabase, 'recordings', remoteUrl, destPath);
                        const publicUrl = await supabase.storage.from('recordings').getPublicUrl(destPath);
                        if (interviewId) {
                            await supabase.from('admin_results').update({ video_url: publicUrl.data.publicUrl }).eq('interview_id', interviewId);
                        }
                    }
                    catch (err) {
                        console.warn('Failed to download/upload livekit output:', err);
                        // fallback: if we have interviewId, save remoteUrl directly
                        if (interviewId) {
                            await supabase.from('admin_results').update({ video_url: remoteUrl }).eq('interview_id', interviewId);
                        }
                    }
                }
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ ok: true }));
            }
            catch (err) {
                const message = String(err?.message ?? err);
                const status = message.includes('authorization') || message.includes('sha256') ? 401 : 500;
                res.writeHead(status, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: String(err) }));
            }
        });
        return;
    }
    // Route: OpenAI realtime / transcript events (POST)
    if (req.method === 'POST' && req.url === '/events/openai') {
        if (!checkAuth(req)) {
            res.writeHead(401);
            res.end(JSON.stringify({ error: 'unauthorized' }));
            return;
        }
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
            try {
                const payload = JSON.parse(body || '{}');
                const { interview_id, speaker, text } = payload;
                if (!interview_id || !text) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'interview_id and text required' }));
                    return;
                }
                let buf = buffers.get(interview_id);
                if (!buf) {
                    const { TranscriptBuffer } = await Promise.resolve().then(() => __importStar(require('./transcriptBuffer')));
                    buf = new TranscriptBuffer(supabase, interview_id);
                    buffers.set(interview_id, buf);
                }
                buf.push({ speaker: speaker === 'agent' ? 'agent' : 'candidate', text });
                res.writeHead(200);
                res.end(JSON.stringify({ ok: true }));
            }
            catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: String(err) }));
            }
        });
        return;
    }
    // Route: relay raw audio to OpenAI Realtime for a given interview
    if (req.method === 'POST' && req.url === '/relay/audio') {
        if (!checkAuth(req)) {
            res.writeHead(401);
            res.end(JSON.stringify({ error: 'unauthorized' }));
            return;
        }
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
            try {
                const payload = JSON.parse(body || '{}');
                const { interview_id, audio_b64 } = payload;
                if (!interview_id || !audio_b64) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'interview_id and audio_b64 required' }));
                    return;
                }
                // ensure buffer exists
                let buf = buffers.get(interview_id);
                if (!buf) {
                    const { TranscriptBuffer } = await Promise.resolve().then(() => __importStar(require('./transcriptBuffer')));
                    buf = new TranscriptBuffer(supabase, interview_id);
                    buffers.set(interview_id, buf);
                }
                // ensure realtime client exists
                let client = realtimeClients.get(interview_id);
                if (!client) {
                    if (!process.env.OPENAI_API_KEY) {
                        res.writeHead(500);
                        res.end(JSON.stringify({ error: 'OPENAI_API_KEY not configured on agent' }));
                        return;
                    }
                    const { OpenAIRealtimeClient } = await Promise.resolve().then(() => __importStar(require('./openaiRealtimeClient')));
                    client = new OpenAIRealtimeClient(process.env.OPENAI_API_KEY, interview_id, buf);
                    client.connect();
                    realtimeClients.set(interview_id, client);
                }
                client.sendAudioBase64(audio_b64);
                res.writeHead(200);
                res.end(JSON.stringify({ ok: true }));
            }
            catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: String(err) }));
            }
        });
        return;
    }
    // Route: generate LiveKit access token for a server bot to join
    if (req.method === 'POST' && req.url === '/livekit/token') {
        if (!checkAuth(req)) {
            res.writeHead(401);
            res.end(JSON.stringify({ error: 'unauthorized' }));
            return;
        }
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', async () => {
            try {
                const { roomName, participant } = JSON.parse(body || '{}');
                if (!roomName || !participant) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'roomName and participant required' }));
                    return;
                }
                if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET || !LIVEKIT_URL) {
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: 'LiveKit not configured on agent' }));
                    return;
                }
                const { AccessToken, VideoGrant } = await Promise.resolve().then(() => __importStar(require('@livekit/server-sdk')));
                const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
                    identity: participant,
                });
                const grant = new VideoGrant({ room: roomName });
                at.addGrant(grant);
                const jwt = at.toJwt();
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ token: jwt, url: LIVEKIT_URL }));
            }
            catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: String(err) }));
            }
        });
        return;
    }
    res.writeHead(404);
    res.end('Not found');
});
server.listen(PORT, () => {
    console.log(`Agent listening on http://localhost:${PORT}`);
    console.log('Env summary:', { hasLivekit: !!livekit, hasOpenAI: !!openai });
});
// Health endpoint (unauthenticated)
http_1.default.createServer((req, res) => {
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, uptime: process.uptime(), hasLivekit: !!livekit, hasOpenAI: !!openai, buffers: buffers.size }));
        return;
    }
    res.writeHead(404);
    res.end('not found');
}).listen(PORT + 1, () => {
    console.log(`Agent health endpoint listening on http://localhost:${PORT + 1}/health`);
});
