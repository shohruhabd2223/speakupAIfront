import type { SpeakUpApi } from './contract'
import { httpApi } from './http'
import { mockApi } from './mock'

/** VITE_API_MODE=live switches every call to the Django backend (DRF + Channels). */
export const api: SpeakUpApi = import.meta.env.VITE_API_MODE === 'live' ? httpApi : mockApi

export { ApiError } from './contract'
export type * from './types'
