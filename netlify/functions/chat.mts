import type { Config, Context } from '@netlify/functions'
import { answerQuestion } from './_shared/ai'
import { apiError, json, methodNotAllowed, parseBody } from './_shared/http'
import { loadKnowledge } from './_shared/knowledge'
import { chatRequestSchema } from './_shared/schemas'

export default async function handler(request: Request, _context: Context) {
  void _context
  if (request.method !== 'POST') return methodNotAllowed(['POST'])
  const parsed = await parseBody(request, chatRequestSchema)
  if (parsed.error) return parsed.error

  try {
    const knowledge = await loadKnowledge()
    return json(await answerQuestion(parsed.data.message, parsed.data.history, knowledge))
  } catch {
    return apiError(
      503,
      'assistant_unavailable',
      'The assistant could not safely answer right now. Please retry or create a support ticket.',
    )
  }
}

export const config: Config = {
  path: '/api/chat',
}
