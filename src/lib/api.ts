import type { ChatMessage, ChatResponse, Ticket, TicketDraft, TicketPriority, TicketStatus } from '../../shared/types'

interface ApiFailure {
  error?: {
    code?: string
    message?: string
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })
  const body = await response.json().catch(() => ({})) as T & ApiFailure
  if (!response.ok) throw new Error(body.error?.message || 'Something went wrong. Please try again.')
  return body
}

export function askAssistant(message: string, history: ChatMessage[]) {
  return request<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ message, history }),
  })
}

export function createTicket(draft: TicketDraft) {
  return request<{ id: string; status: TicketStatus; createdAt: string }>('/api/tickets', {
    method: 'POST',
    body: JSON.stringify(draft),
  })
}

export async function getTickets() {
  const result = await request<{ tickets: Ticket[] }>('/api/tickets')
  return result.tickets
}

export async function updateTicket(id: string, patch: { status?: TicketStatus; priority?: TicketPriority }) {
  const result = await request<{ ticket: Ticket }>(`/api/tickets/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  return result.ticket
}

export async function resolveTicket(id: string, resolutionSummary: string, promoteToKb: boolean) {
  const result = await request<{ ticket: Ticket }>(`/api/tickets/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolutionSummary, promoteToKb }),
  })
  return result.ticket
}
