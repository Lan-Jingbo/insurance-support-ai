import type { Config, Context } from '@netlify/functions'
import type { KnowledgeEntry } from '../../shared/types'
import { normaliseText } from '../../shared/knowledge'
import { requireAdmin } from './_shared/auth'
import { apiError, json, methodNotAllowed, parseBody } from './_shared/http'
import { resolveTicketSchema } from './_shared/schemas'
import { getTicket, saveLearnedKnowledge, saveTicket } from './_shared/storage'

function keywordsFromTicket(subject: string, category: string) {
  return [...new Set(
    normaliseText(`${subject} ${category}`)
      .split(' ')
      .filter((token) => token.length > 3)
      .slice(0, 10),
  )]
}

export default async function handler(request: Request, context: Context) {
  if (request.method !== 'POST') return methodNotAllowed(['POST'])
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  const id = context.params.id
  if (!id) return apiError(400, 'missing_ticket_id', 'A ticket ID is required.')
  const parsed = await parseBody(request, resolveTicketSchema)
  if (parsed.error) return parsed.error

  try {
    const ticket = await getTicket(id)
    if (!ticket) return apiError(404, 'ticket_not_found', 'Ticket not found.')
    const now = new Date().toISOString()

    if (parsed.data.promoteToKb) {
      const entry: KnowledgeEntry = {
        id: `kb-ticket-${ticket.id}`,
        question: ticket.subject,
        answer: parsed.data.resolutionSummary,
        keywords: keywordsFromTicket(ticket.subject, ticket.category),
        topic: ticket.category,
        provenance: 'ticket-resolution',
        createdAt: now,
        updatedAt: now,
      }
      await saveLearnedKnowledge(entry)
    }

    const updated = {
      ...ticket,
      status: 'resolved' as const,
      resolutionSummary: parsed.data.resolutionSummary,
      promotedToKb: parsed.data.promoteToKb,
      updatedAt: now,
      resolvedAt: now,
    }
    await saveTicket(updated)
    return json({ ticket: updated })
  } catch {
    return apiError(503, 'ticket_resolution_failed', 'The resolution could not be saved.')
  }
}

export const config: Config = {
  path: '/api/tickets/:id/resolve',
}
