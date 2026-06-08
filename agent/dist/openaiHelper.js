"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOpenAI = createOpenAI;
exports.analyzeTranscript = analyzeTranscript;
const openai_1 = require("openai");
function createOpenAI(apiKey) {
    if (!apiKey)
        return null;
    return new openai_1.OpenAI({ apiKey });
}
// Placeholder: function to send the final transcript to OpenAI for scoring
async function analyzeTranscript(openai, transcriptText) {
    const prompt = `Given the following interview transcript, provide a JSON object with ai_score (0-100), strengths, weaknesses, recommendation (hire|no-hire):\n\n${transcriptText}`;
    const resp = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
    });
    return resp;
}
