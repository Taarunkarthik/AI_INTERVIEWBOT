Playwright Bot
================

This folder contains a scaffold `record_bot_playwright.ts` which uses Playwright
to open a headless Chromium, join a LiveKit room using the LiveKit browser SDK,
capture remote audio tracks (via `captureStream()`), and POST base64 audio chunks
to the agent `/relay/audio` endpoint.

Quick run (example):

1. Install Playwright and build the agent tools dependencies:

```bash
cd web/agent
npm install playwright
```

2. Export env variables (example):

```bash
export LIVEKIT_URL=wss://ai-interviewbot-4ehv6dc6.livekit.cloud
export LIVEKIT_TOKEN=<token-from-/livekit/token>
export LIVEKIT_ROOM=interview-123
export INTERVIEW_ID=123
export AGENT_RELAY_URL=http://localhost:4000/relay/audio
```

3. Run the script via ts-node (or compile and run):

```bash
npx ts-node tools/record_bot_playwright.ts
```

Notes:
- This is a scaffold and may require adjustments for MIME types and browser support.
- In production, prefer server-side WebRTC or a lightweight headless browser in a container with proper audio handling.
