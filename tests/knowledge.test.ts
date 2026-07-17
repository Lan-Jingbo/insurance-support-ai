import { describe, expect, it } from 'vitest'
import seedEntries from '../shared/knowledge-base.json'
import { findDirectKnowledgeMatch, looksLikeHealthInsuranceQuery, rankKnowledge } from '../shared/knowledge'
import type { KnowledgeEntry } from '../shared/types'

const entries = seedEntries as KnowledgeEntry[]

describe('knowledge routing', () => {
  it.each([
    ['What is my deductible?', 'kb-deductible'],
    ['How do I file a claim?', 'kb-file-claim'],
    ['Is physiotherapy covered?', 'kb-physiotherapy'],
    ['What is the cashless hospitalisation process?', 'kb-cashless-hospitalisation'],
  ])('routes %s to %s', (query, expectedId) => {
    expect(findDirectKnowledgeMatch(query, entries)?.entry.id).toBe(expectedId)
  })

  it('handles natural claim-status phrasing', () => {
    expect(rankKnowledge('Where can I track my claim status?', entries)[0].entry.id).toBe('kb-claim-status')
  })

  it('recognises in-scope Singapore insurance language', () => {
    expect(looksLikeHealthInsuranceQuery('Can MediSave pay my insurance premium?')).toBe(true)
    expect(looksLikeHealthInsuranceQuery('Write a recipe for pasta')).toBe(false)
  })

  it('makes a promoted resolution immediately retrievable', () => {
    const learned: KnowledgeEntry = {
      id: 'kb-ticket-demo',
      question: 'Can I claim for an ambulance ride?',
      answer: 'Emergency ambulance cover is subject to the policy schedule.',
      keywords: ['ambulance', 'emergency transport'],
      topic: 'coverage',
      provenance: 'ticket-resolution',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    expect(findDirectKnowledgeMatch('Is my emergency ambulance covered?', [...entries, learned])?.entry.id).toBe('kb-ticket-demo')
  })
})
