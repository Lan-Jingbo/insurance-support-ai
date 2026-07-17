import { describe, expect, it } from 'vitest'
import { chatRequestSchema, resolveTicketSchema, ticketDraftSchema } from '../netlify/functions/_shared/schemas'

describe('API validation', () => {
  it('rejects an empty chat message', () => {
    expect(chatRequestSchema.safeParse({ message: ' ', history: [] }).success).toBe(false)
  })

  it('requires ticket consent and a valid email', () => {
    const result = ticketDraftSchema.safeParse({
      name: 'A User',
      email: 'not-an-email',
      subject: 'Claim query',
      category: 'claims',
      priority: 'normal',
      transcript: [{ role: 'user', content: 'Help with my claim' }],
      consent: false,
    })
    expect(result.success).toBe(false)
  })

  it('requires a useful resolution summary', () => {
    expect(resolveTicketSchema.safeParse({ resolutionSummary: 'Done', promoteToKb: true }).success).toBe(false)
    expect(resolveTicketSchema.safeParse({ resolutionSummary: 'The customer should submit an itemised bill.', promoteToKb: true }).success).toBe(true)
  })
})
