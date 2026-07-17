export type ChatRole = 'user' | 'assistant'
export type AnswerSource = 'kb' | 'web' | 'guardrail'
export type TicketStatus = 'open' | 'in_progress' | 'resolved'
export type TicketPriority = 'low' | 'normal' | 'high'

export interface ChatMessage {
  id?: string
  role: ChatRole
  content: string
  createdAt?: string
  meta?: ChatResponse
}

export interface Citation {
  title: string
  url: string
  domain: string
}

export interface ChatResponse {
  answer: string
  source: AnswerSource
  confidence: number | null
  citations: Citation[]
  matchedKbIds: string[]
  canEscalate: boolean
  topic?: string
  serviceUnavailable?: boolean
}

export interface KnowledgeEntry {
  id: string
  question: string
  answer: string
  keywords: string[]
  topic: string
  provenance: 'seed' | 'ticket-resolution'
  createdAt: string
  updatedAt: string
}

export interface TicketDraft {
  name: string
  email: string
  subject: string
  category: string
  priority: TicketPriority
  transcript: ChatMessage[]
  consent: boolean
}

export interface Ticket extends Omit<TicketDraft, 'consent'> {
  id: string
  status: TicketStatus
  resolutionSummary: string | null
  promotedToKb: boolean
  createdAt: string
  updatedAt: string
  resolvedAt: string | null
}
