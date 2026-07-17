import { getDeployStore, getStore } from '@netlify/blobs'
import type { KnowledgeEntry, Ticket } from '../../../shared/types'
import { isProductionDeploy } from './env'

function environmentStore(name: string) {
  if (isProductionDeploy()) {
    return getStore(name, { consistency: 'strong' })
  }
  return getDeployStore(name)
}

export function ticketStore() {
  return environmentStore('support-tickets')
}

export function learnedKnowledgeStore() {
  return environmentStore('learned-knowledge')
}

export async function saveTicket(ticket: Ticket) {
  await ticketStore().setJSON(`ticket/${ticket.id}`, ticket)
}

export async function getTicket(id: string) {
  return ticketStore().get(`ticket/${id}`, { type: 'json' }) as Promise<Ticket | null>
}

export async function listTickets() {
  const store = ticketStore()
  const { blobs } = await store.list({ prefix: 'ticket/' })
  const tickets = await Promise.all(
    blobs.map(({ key }) => store.get(key, { type: 'json' }) as Promise<Ticket | null>),
  )
  return tickets
    .filter((ticket): ticket is Ticket => Boolean(ticket))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export async function saveLearnedKnowledge(entry: KnowledgeEntry) {
  await learnedKnowledgeStore().setJSON(`entry/${entry.id}`, entry)
}

export async function listLearnedKnowledge() {
  const store = learnedKnowledgeStore()
  const { blobs } = await store.list({ prefix: 'entry/' })
  const entries = await Promise.all(
    blobs.map(({ key }) => store.get(key, { type: 'json' }) as Promise<KnowledgeEntry | null>),
  )
  return entries.filter((entry): entry is KnowledgeEntry => Boolean(entry))
}
