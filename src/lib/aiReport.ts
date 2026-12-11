import { api } from '@/api'
import type { AiErrorInput } from '@/api/contract'
import { toast } from '@/components/ui/toast'

/** Sends “Report an AI error” to the quality team (AC-36) and thanks the learner. */
export function reportAiError(input: AiErrorInput, thanks: string) {
  void api.ai.report(input).catch(() => {})
  toast(thanks, 'success')
}
