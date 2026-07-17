import { z } from 'zod'

export const messageSchema = z.object({
  id: z.string().max(100).optional(),
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(4_000),
  createdAt: z.string().datetime().optional(),
}).strip()

export const chatRequestSchema = z.object({
  message: z.string().trim().min(2).max(1_200),
  history: z.array(messageSchema).max(10).default([]),
})

export const ticketDraftSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().min(4).max(140),
  category: z.enum(['claims', 'coverage', 'payments', 'hospitalisation', 'policy', 'other']),
  priority: z.enum(['low', 'normal', 'high']),
  transcript: z.array(messageSchema).min(1).max(20),
  consent: z.literal(true),
})

export const ticketPatchSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved']).optional(),
  priority: z.enum(['low', 'normal', 'high']).optional(),
}).refine((value) => Object.keys(value).length > 0, 'Submit at least one change.')

export const resolveTicketSchema = z.object({
  resolutionSummary: z.string().trim().min(12).max(2_000),
  promoteToKb: z.boolean().default(false),
})
