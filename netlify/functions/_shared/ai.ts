import Anthropic from '@anthropic-ai/sdk'
import type { ChatMessage, ChatResponse, Citation, KnowledgeEntry } from '../../../shared/types'
import { findDirectKnowledgeMatch, looksLikeHealthInsuranceQuery, rankKnowledge } from '../../../shared/knowledge'
import { getSecret } from './env'

const OFFICIAL_SINGAPORE_DOMAINS = [
  'moh.gov.sg',
  'cpf.gov.sg',
  'moneysense.gov.sg',
  'mas.gov.sg',
  'healthhub.sg',
  'aic.sg',
]

interface ClassifierResult {
  route: 'kb' | 'web' | 'out_of_scope'
  answer: string
  confidence: number
  matchedKbIds: string[]
  topic: string
}

function guardrail(answer: string, serviceUnavailable = false): ChatResponse {
  return {
    answer,
    source: 'guardrail',
    confidence: null,
    citations: [],
    matchedKbIds: [],
    canEscalate: true,
    serviceUnavailable,
  }
}

function client() {
  const apiKey = getSecret('ANTHROPIC_API_KEY')
  return apiKey ? new Anthropic({ apiKey }) : null
}

async function classifyWithKnowledge(
  anthropic: Anthropic,
  message: string,
  history: ChatMessage[],
  entries: KnowledgeEntry[],
): Promise<ClassifierResult> {
  const candidates = rankKnowledge(message, entries).slice(0, 8).map(({ entry }) => entry)
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 800,
    system: [
      'You are a careful customer-support router for a fictional Singapore health insurer.',
      'Use only the supplied knowledge entries for KB answers. Never invent policy facts.',
      'Choose web only for general Singapore health-insurance questions that the KB cannot answer.',
      'Choose out_of_scope for unrelated, medical-diagnosis, emergency, or cross-country questions.',
      'For emergencies, advise the user to contact emergency services rather than giving medical advice.',
    ].join(' '),
    messages: [{
      role: 'user',
      content: JSON.stringify({
        question: message,
        recentConversation: history.slice(-6).map(({ role, content }) => ({ role, content })),
        knowledgeEntries: candidates,
      }),
    }],
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            route: { type: 'string', enum: ['kb', 'web', 'out_of_scope'] },
            answer: { type: 'string' },
            confidence: { type: 'number', minimum: 0, maximum: 1 },
            matchedKbIds: { type: 'array', items: { type: 'string' } },
            topic: { type: 'string' },
          },
          required: ['route', 'answer', 'confidence', 'matchedKbIds', 'topic'],
        },
      },
    },
  })

  const textBlock = response.content.find((block) => block.type === 'text')
  if (!textBlock || textBlock.type !== 'text') throw new Error('Claude returned no classifier result.')
  return JSON.parse(textBlock.text) as ClassifierResult
}

function citationFromUnknown(value: unknown): Citation | null {
  if (!value || typeof value !== 'object') return null
  const citation = value as Record<string, unknown>
  const url = typeof citation.url === 'string' ? citation.url : null
  if (!url) return null
  try {
    const parsed = new URL(url)
    return {
      title: typeof citation.title === 'string' ? citation.title : parsed.hostname,
      url,
      domain: parsed.hostname.replace(/^www\./, ''),
    }
  } catch {
    return null
  }
}

async function answerFromWeb(anthropic: Anthropic, message: string, history: ChatMessage[]): Promise<ChatResponse> {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 1_200,
    system: [
      'You provide general educational information about Singapore health insurance only.',
      'Search only the configured official Singapore sources. Cite every factual claim from the web.',
      'Do not present general web information as the customer\'s policy terms, medical advice, or a coverage guarantee.',
      'If the official sources do not answer the question, say so and recommend creating a support ticket.',
    ].join(' '),
    messages: [{
      role: 'user',
      content: JSON.stringify({
        question: message,
        recentConversation: history.slice(-4).map(({ role, content }) => ({ role, content })),
      }),
    }],
    tools: [{
      type: 'web_search_20250305',
      name: 'web_search',
      max_uses: 3,
      allowed_domains: OFFICIAL_SINGAPORE_DOMAINS,
      user_location: {
        type: 'approximate',
        country: 'SG',
        timezone: 'Asia/Singapore',
      },
    }],
  })

  const answerParts: string[] = []
  const citationMap = new Map<string, Citation>()
  for (const block of response.content) {
    if (block.type !== 'text') continue
    answerParts.push(block.text)
    const citations = 'citations' in block && Array.isArray(block.citations) ? block.citations : []
    for (const rawCitation of citations) {
      const citation = citationFromUnknown(rawCitation)
      if (citation && OFFICIAL_SINGAPORE_DOMAINS.some((domain) => citation.domain.endsWith(domain))) {
        citationMap.set(citation.url, citation)
      }
    }
  }

  if (!answerParts.length) throw new Error('Claude returned no web answer.')
  return {
    answer: answerParts.join('\n\n'),
    source: 'web',
    confidence: null,
    citations: [...citationMap.values()],
    matchedKbIds: [],
    canEscalate: true,
    topic: 'Singapore health insurance',
  }
}

export async function answerQuestion(message: string, history: ChatMessage[], entries: KnowledgeEntry[]) {
  const directMatch = findDirectKnowledgeMatch(message, entries)
  if (directMatch) {
    return {
      answer: directMatch.entry.answer,
      source: 'kb',
      confidence: Math.round(directMatch.score * 100) / 100,
      citations: [],
      matchedKbIds: [directMatch.entry.id],
      canEscalate: true,
      topic: directMatch.entry.topic,
    } satisfies ChatResponse
  }

  const anthropic = client()
  if (!anthropic) {
    if (!looksLikeHealthInsuranceQuery(message)) {
      return guardrail('I can only help with Singapore health-insurance questions. Try asking about claims, coverage, premiums or hospital admission.')
    }
    return guardrail('Live AI and official-source search are temporarily unavailable. The knowledge base did not contain a confident answer, so please create a support ticket for a human review.', true)
  }

  const classification = await classifyWithKnowledge(anthropic, message, history, entries)
  if (classification.route === 'out_of_scope') {
    return guardrail(classification.answer || 'I can only help with Singapore health-insurance questions.')
  }
  if (classification.route === 'kb') {
    const validIds = classification.matchedKbIds.filter((id) => entries.some((entry) => entry.id === id))
    if (!validIds.length) throw new Error('Claude selected a missing knowledge entry.')
    return {
      answer: classification.answer,
      source: 'kb',
      confidence: classification.confidence,
      citations: [],
      matchedKbIds: validIds,
      canEscalate: true,
      topic: classification.topic,
    } satisfies ChatResponse
  }

  return answerFromWeb(anthropic, message, history)
}
