import type { TFunction } from 'i18next'
import { ApiError } from '@/api/contract'

/** Text for a failed API call: the server's error code translated (errors.<code>), or a generic message. */
export function errorMessage(t: TFunction, error: unknown, fallbackKey = 'common.error'): string {
  const fallback = t(fallbackKey as never) as string
  if (error instanceof ApiError) {
    if (error.code === 'network') return t('errors.network' as never, { defaultValue: fallback }) as string
    return t(`errors.${error.code}` as never, { defaultValue: fallback }) as string
  }
  return fallback
}
