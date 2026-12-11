import { create } from 'zustand'
import { api } from '@/api'
import type { ServerConfig } from '@/api/contract'

interface ConfigState {
  config: ServerConfig | null
  load(): Promise<void>
}

/** Server capabilities (sandbox parts, AI model). Loaded once when the app starts. */
export const useServerConfig = create<ConfigState>((set, get) => ({
  config: null,
  async load() {
    if (get().config) return
    try {
      set({ config: await api.config() })
    } catch {
      /* offline: notes stay hidden */
    }
  },
}))

/** True when the given sandbox is active (always true in mock mode). */
export function useSandbox(key: keyof ServerConfig['sandbox']): boolean {
  return useServerConfig((s) => api.mode === 'mock' || !!s.config?.sandbox[key])
}
