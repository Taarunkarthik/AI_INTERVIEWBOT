# AI Interview Agent

This folder contains a minimal scaffold for the LiveKit ↔ OpenAI agent worker.

Quick start (local)

1. Install dependencies

```bash
cd web/agent
npm install
```

2. Set env vars (see `../.env.local` or copy to `web/agent/.env`)

Required:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY` (optional but recommended)
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (for LiveKit integration)

3. Run in dev

```bash
npm run dev
```

This scaffold logs a simple environment summary. Implement room subscription, audio relay and OpenAI Realtime connection in `src/index.ts`.
