import type { KnowledgeEntry } from './types'

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'can', 'do', 'for', 'how', 'i', 'in', 'is', 'it',
  'my', 'of', 'on', 'the', 'to', 'what', 'where', 'with', 'you', 'your',
])

export function normaliseText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s&>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokens(value: string) {
  return new Set(
    normaliseText(value)
      .split(' ')
      .filter((token) => token.length > 1 && !STOP_WORDS.has(token)),
  )
}

function overlapScore(left: Set<string>, right: Set<string>) {
  if (!left.size || !right.size) return 0
  const intersection = [...left].filter((token) => right.has(token)).length
  return intersection / Math.min(left.size, right.size)
}

export interface KnowledgeMatch {
  entry: KnowledgeEntry
  score: number
}

export function rankKnowledge(query: string, entries: KnowledgeEntry[]): KnowledgeMatch[] {
  const queryNormalised = normaliseText(query)
  const queryTokens = tokens(query)

  return entries
    .map((entry) => {
      const question = normaliseText(entry.question)
      const phraseMatch = question === queryNormalised || queryNormalised.includes(question)
      const keywordMatch = entry.keywords.some((keyword) => queryNormalised.includes(normaliseText(keyword)))
      const questionOverlap = overlapScore(queryTokens, tokens(entry.question))
      const keywordOverlap = overlapScore(queryTokens, tokens(entry.keywords.join(' ')))
      const score = phraseMatch
        ? 1
        : Math.min(0.98, Math.max(questionOverlap, keywordOverlap) + (keywordMatch ? 0.35 : 0))
      return { entry, score }
    })
    .sort((left, right) => right.score - left.score)
}

export function findDirectKnowledgeMatch(query: string, entries: KnowledgeEntry[]) {
  const [best] = rankKnowledge(query, entries)
  return best && best.score >= 0.72 ? best : null
}

const INSURANCE_TERMS = [
  'insurance', 'policy', 'claim', 'premium', 'deductible', 'coverage', 'covered',
  'hospital', 'hospitalisation', 'hospitalization', 'physiotherapy', 'medishield',
  'medisave', 'careshield', 'health plan', 'pre-authorisation', 'preauthorization',
  'copay', 'co-pay', 'benefit', 'ward', 'insurer', 'medical bill', 'panel doctor',
]

export function looksLikeHealthInsuranceQuery(query: string) {
  const normalised = normaliseText(query)
  return INSURANCE_TERMS.some((term) => normalised.includes(normaliseText(term)))
}
