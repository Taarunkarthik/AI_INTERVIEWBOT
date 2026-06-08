# Automated AI Interviewer Platform Architecture & Implementation Plan

This document outlines the system architecture and implementation strategy for the Automated AI Interviewer Platform. It covers the core requirements including scheduling, real-time AI interviewing, proctored media streaming, and secure admin access.

---

## 1. System Architecture Diagram & Data Flow

The system leverages a highly decoupled architecture to ensure ultra-low latency for the voice AI while keeping the Next.js frontend responsive.

```mermaid
graph TD
    User([Candidate Web Browser]) -->|Next.js UI| NextJS[Next.js App Server]
    User -->|WebRTC Audio/Video/Screen| LiveKit[LiveKit Cloud / Media Server]
    NextJS -->|Postgres / REST| Supabase[(Supabase DB & Storage)]
    
    LiveKit -->|Audio Stream| AIAgent[LiveKit AI Agent Worker Python/Node]
    AIAgent <-->|WebRTC / WebSocket| OpenAI[OpenAI Realtime API]
    
    AIAgent -.->|Egress MP4 Upload| Supabase
    AIAgent -.->|Transcript & Insights| Supabase
```

### Data Flow for Live Interview
1. **Pre-flight:** The Candidate accesses the Next.js app, authenticates, and books a slot. The Next.js app generates a LiveKit token for the room.
2. **Permissions:** Browser requests Cam, Mic, and Screen Share.
3. **Connection:** The Candidate connects to the LiveKit room.
4. **AI Bot joins:** A LiveKit Agent worker (running in the backend) joins the room. It acts as the bridge between LiveKit's audio tracks and the OpenAI Realtime API.
5. **Real-time processing:** OpenAI processes the candidate's speech via the Realtime API (handling STT, LLM reasoning, and TTS simultaneously to achieve `<1s` latency) and streams the voice back into the LiveKit room.
6. **Completion:** LiveKit Egress composites the video streams into an MP4 and uploads it to Supabase Storage. The Agent writes the final transcript and evaluation metrics to the database.

---

## 2. Database Schema

We will use PostgreSQL (via Supabase) with the following relational schema.

```mermaid
erDiagram
    users ||--o{ schedules : books
    users ||--o{ interviews : takes
    schedules ||--o| interviews : has
    interviews ||--o| admin_results : generates
    
    users {
        uuid id PK
        string email
        string role "candidate | admin"
        timestamp created_at
    }
    schedules {
        uuid id PK
        uuid candidate_id FK
        timestamp start_time
        timestamp end_time
        string status "pending | completed"
    }
    interviews {
        uuid id PK
        uuid candidate_id FK
        uuid schedule_id FK
        string resume_url
        string status "scheduled | in_progress | completed"
        timestamp started_at
        timestamp completed_at
    }
    admin_results {
        uuid id PK
        uuid interview_id FK
        string video_url
        jsonb transcript
        int ai_score
        text strengths
        text weaknesses
        string recommendation "hire | no-hire"
    }
```

---

## 3. Media & Proctored Streaming Strategy

Capturing multiple high-bandwidth streams (Webcam + Mic + 1080p Screen Share) can severely impact frontend performance if not handled correctly.

**Capture Strategy:**
- Use `navigator.mediaDevices.getUserMedia()` for audio/video.
- Use `navigator.mediaDevices.getDisplayMedia()` for screen share.
- **Optimization:** Render only low-resolution, low-framerate previews locally in the candidate's DOM. 

**Proctoring & Anti-cheat:**
- Listen to the `visibilitychange` event on the document to track if the user switches tabs.
- Ensure the screen share track is active and explicitly capturing the "Entire Screen" rather than a specific window (enforced via constraints if the browser permits).

**Cloud Storage Strategy (LiveKit Egress):**
- Instead of the Next.js frontend attempting to record and upload massive blobs, we offload this to **LiveKit Egress**.
- LiveKit Egress runs server-side, composites the webcam stream (picture-in-picture) onto the screen share, and automatically uploads the final `.mp4` file directly to a Supabase Storage Bucket or AWS S3 once the interview terminates.

---

## 4. Step-by-Step Backend Implementation Guide

To efficiently process and store the real-time conversation transcript without bottlenecking the database:

1. **Initialization:** When the interview starts, create an empty `admin_results` row in Supabase with `transcript: []`.
2. **Buffering Events:** As the OpenAI Realtime API emits `conversation.item.created` events (representing STT or TTS chunks), the LiveKit Agent worker receives them.
3. **Debounced Writes:** The worker buffers these dialogue turns in memory. Every 5 seconds, or when a speaker finishes a turn, it flushes the buffer to Supabase.
4. **Append Query:** The update uses PostgreSQL's JSONB appending capabilities to prevent race conditions:
   ```sql
   UPDATE admin_results 
   SET transcript = transcript || '[{"speaker": "candidate", "text": "Hello, I am ready."}]'::jsonb
   WHERE interview_id = '123';
   ```
5. **Post-Interview Analysis:** Once the call disconnects, the Agent worker sends the full transcript to a standard LLM endpoint (e.g., GPT-4o) alongside the candidate's resume to generate the final `ai_score`, `strengths`, `weaknesses`, and `recommendation`. It then performs one final update to the `admin_results` table.

---

## 5. Admin Authorization Security

We must guarantee that regular candidates cannot access `admin_results` or other candidates' data. We achieve this using Supabase Row Level Security (RLS) and Next.js Server Middleware.

**1. Supabase RLS Policies (Database Level):**
By default, table reads/writes are denied. We add a policy that reads the user's role from their JWT claim:
```sql
ALTER TABLE admin_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins have full access" 
ON admin_results 
FOR ALL 
USING ( (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' );
```
Because of RLS, even if a candidate somehow guesses the API endpoint for an interview result, the database will return exactly `0` rows.

**2. Custom JWT Claims:**
We will create a Supabase Auth Hook (or database trigger on user creation) that injects `role: "admin"` into the user's secure App Metadata for specific whitelisted admin emails.

**3. Next.js Middleware (Application Level):**
The `middleware.ts` file in Next.js will intercept all requests to `/admin/*`. It will verify the user's session cookie. If the user's role is not `admin`, they are immediately redirected to the `/dashboard` or `/login` page before any UI components even render.

---

## Verification Plan

### Automated Tests
- `npm run test` for UI component validation (Next.js).
- Supabase local testing to verify RLS policies block unauthorized candidate queries to `admin_results`.

### Manual Verification
- **Candidate Flow:** Register a test candidate, upload a sample resume, and schedule an interview.
- **Permissions:** Verify browser strictly asks for Cam/Mic/Screen Share before proceeding.
- **AI Latency:** Conduct the interview and observe the delay between speaking and AI response (target: < 1 second).
- **Admin Access:** Login as Admin, verify the candidate's MP4 video plays correctly, the transcript is accurate, and the AI evaluation summary is present. Verify candidate cannot access the admin URL.
