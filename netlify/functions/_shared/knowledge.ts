import seedEntries from '../../../shared/knowledge-base.json'
import type { KnowledgeEntry } from '../../../shared/types'
import { listLearnedKnowledge } from './storage'

export async function loadKnowledge(): Promise<KnowledgeEntry[]> {
  let learned: KnowledgeEntry[] = []
  try {
    learned = await listLearnedKnowledge()
  } catch {
    // Static knowledge must remain available if the preview/local Blob store is unavailable.
  }
  return [...(seedEntries as KnowledgeEntry[]), ...learned]
}
