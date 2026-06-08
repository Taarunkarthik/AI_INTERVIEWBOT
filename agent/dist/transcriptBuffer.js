"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TranscriptBuffer = void 0;
class TranscriptBuffer {
    constructor(client, interviewId, flushIntervalMs = 5000) {
        this.buffer = [];
        this.timer = null;
        this.flushIntervalMs = 5000;
        this.client = client;
        this.interviewId = interviewId;
        this.flushIntervalMs = flushIntervalMs;
    }
    push(turn) {
        this.buffer.push({ ...turn, ts: new Date().toISOString() });
        this.scheduleFlush();
    }
    scheduleFlush() {
        if (this.timer)
            return;
        this.timer = setTimeout(() => this.flush().catch((e) => console.error('Flush failed', e)), this.flushIntervalMs);
    }
    async flush() {
        if (this.buffer.length === 0) {
            this.clearTimer();
            return;
        }
        const toWrite = this.buffer;
        this.buffer = [];
        this.clearTimer();
        // Use a Postgres function to atomically append JSONB to the transcript array.
        try {
            // Ensure we send a JSONB array of objects
            const newEntries = toWrite;
            const { data, error } = await this.client.rpc('append_admin_transcript', {
                interview_id: this.interviewId,
                new_entries: newEntries,
            });
            if (error)
                throw error;
            return data;
        }
        catch (err) {
            console.error('Failed to write transcript to Supabase via RPC', err);
            // on failure, restore buffer for retry
            this.buffer.unshift(...toWrite);
            this.scheduleFlush();
        }
    }
    clearTimer() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
    async forceFlush() {
        await this.flush();
    }
}
exports.TranscriptBuffer = TranscriptBuffer;
