import type { Config, Context } from '@netlify/functions'
import { requireAdmin } from './_shared/auth'
import { apiError, json, methodNotAllowed, parseBody } from './_shared/http'
import { ticketPatchSchema } from './_shared/schemas'
import { getTicket, saveTicket } from './_shared/storage'

export default async function handler(request: Request, context: Context) {
  if (!['GET', 'PATCH'].includes(request.method)) return methodNotAllowed(['GET', 'PATCH'])
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  const id = context.params.id
  if (!id) return apiError(400, 'missing_ticket_id', 'A ticket ID is required.')

  try {
    const ticket = await getTicket(id)
    if (!ticket) return apiError(404, 'ticket_not_found', 'Ticket not found.')
    if (request.method === 'GET') return json({ ticket })

    const parsed = await parseBody(request, ticketPatchSchema)
    if (parsed.error) return parsed.error
    const updated = {
      ...ticket,
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    }
    await saveTicket(updated)
    return json({ ticket: updated })
  } catch {
    return apiError(503, 'ticket_store_unavailable', 'The ticket could not be updated.')
  }
}

export const config: Config = {
  path: '/api/tickets/:id',
}
