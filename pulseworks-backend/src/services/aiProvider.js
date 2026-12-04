import { HttpError } from '../middleware/errors.js'

const defaultModel = 'nvidia/nemotron-3-ultra-550b-a55b:free'

export async function requestAIJson({ systemPrompt, userContent, maxTokens }) {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new HttpError(503, 'AI service is not configured. Set OPENROUTER_API_KEY in the backend .env')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30_000)

  let upstream
  try {
    upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || defaultModel,
        response_format: { type: 'json_object' },
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ]
      })
    })
  } catch (error) {
    if (error.name === 'AbortError') throw new HttpError(504, 'AI provider timed out')
    console.error('OpenRouter connection failed:', error)
    throw new HttpError(502, 'AI provider request failed')
  } finally {
    clearTimeout(timeout)
  }

  if (!upstream.ok) {
    console.error('OpenRouter returned status:', upstream.status)
    throw new HttpError(502, 'OpenRouter request failed. Check the API key, model availability, and provider limits.')
  }

  let payload
  try {
    payload = await upstream.json()
  } catch {
    throw new HttpError(502, 'OpenRouter returned an invalid response')
  }

  const content = payload?.choices?.[0]?.message?.content
  if (typeof content !== 'string') throw new HttpError(502, 'OpenRouter returned an invalid response')

  let result
  try {
    result = JSON.parse(content)
  } catch {
    throw new HttpError(502, 'OpenRouter returned a response that was not valid JSON')
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new HttpError(502, 'OpenRouter returned an invalid response')
  }

  return result
}
