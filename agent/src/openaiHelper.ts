import { OpenAI } from 'openai'

export function createOpenAI(apiKey?: string) {
  if (!apiKey) return null
  return new OpenAI({ apiKey })
}

// Placeholder: function to send the final transcript to OpenAI for scoring
export async function analyzeTranscript(openai: OpenAI, transcriptText: string) {
  const prompt = `Given the following interview transcript, provide a JSON object with ai_score (0-100), strengths, weaknesses, recommendation (hire|no-hire):\n\n${transcriptText}`
  const resp = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
  })
  return resp
}
