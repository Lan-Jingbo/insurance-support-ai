import type { Config, Context } from '@netlify/functions'
import type { Ticket } from '../../shared/types'
import { requireAdmin } from './_shared/auth'
import { apiError, json, methodNotAllowed, parseBody } from './_shared/http'
import { ticketDraftSchema } from './_shared/schemas'
import { listTickets, saveTicket } from './_shared/storage'

async function createTicket(request: Request) {
  const parsed = await parseBody(request, ticketDraftSchema)
  if (parsed.error) return parsed.error
  const now = new Date().toISOString()
  const draft = {
    name: parsed.data.name,
    email: parsed.data.email,
    subject: parsed.data.subject,
    category: parsed.data.category,
    priority: parsed.data.priority,
    transcript: parsed.data.transcript,
  }
  const ticket: Ticket = {
    ...draft,
    id: crypto.randomUUID(),
    status: 'open',
    resolutionSummary: null,
    promotedToKb: false,
    createdAt: now,
    updatedAt: now,
    resolvedAt: null,
  }

  try {
    await saveTicket(ticket)
    return json({ id: ticket.id, status: ticket.status, createdAt: ticket.createdAt }, { status: 201 })
  } catch {
    return apiError(503, 'ticket_store_unavailable', 'Your ticket could not be saved. Please try again.')
  }
}

async function getTickets() {
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  try {
    return json({ tickets: await listTickets() })
  } catch {
    return apiError(503, 'ticket_store_unavailable', 'Tickets could not be loaded.')
  }
}

export default async function handler(request: Request, _context: Context) {
  void _context
  if (request.method === 'POST') return createTicket(request)
  if (request.method === 'GET') return getTickets()
  return methodNotAllowed(['GET', 'POST'])
}

export const config: Config = {
  path: '/api/tickets',
}
