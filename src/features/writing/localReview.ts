import type { Track } from '@/api/types'
import { sentences, words } from '@/lib/text'
import type { LocalWritingReview } from '@/store/progress'

/** Instant, offline sentence-level check (ported from the original workshop). The UI translates the code. */
export function localReview(track: Track, original: string, revision: string): LocalWritingReview {
  const changed = original.trim() !== revision.trim()
  const previous = sentences(original)
  const revised = sentences(revision)
  const sentence = revised.find((s) => !previous.includes(s)) || revised[0] || ''
  const vague = sentence.match(/\b(?:really good|very good|very bad|good|bad|nice|stuff|things)\b/i)
  const reason = sentence.match(/\b(?:because|since)\b/i)
  if (!sentence) return { code: 'empty', sentence }
  if (!changed && original.trim()) return { code: 'unchanged', sentence }
  if (!/[.!?]$/.test(sentence)) return { code: 'punctuation', sentence }
  if (words(sentence).length > 35) return { code: 'long', sentence, count: words(sentence).length }
  if (vague) return { code: 'vague', sentence, word: vague[0] }
  if (reason) return { code: 'reason', sentence, word: reason[0] }
  return { code: track === 'CEFR' ? 'reader' : 'detail', sentence }
}
