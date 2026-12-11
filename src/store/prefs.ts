import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lang } from '@/api/types'

interface PrefsState {
  lang: Lang
  /** true once the person picked a language explicitly */
  chosen: boolean
  largeText: boolean
  reduceMotion: boolean
  slowSpeech: boolean
  voice: 'sarah' | 'george' | 'charlie'
  setLang(lang: Lang): void
  set(patch: Partial<Omit<PrefsState, 'set' | 'setLang'>>): void
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      lang: 'uz',
      chosen: false,
      largeText: false,
      reduceMotion: false,
      slowSpeech: false,
      voice: 'george',
      setLang: (lang) => set({ lang, chosen: true }),
      set: (patch) => set(patch),
    }),
    { name: 'speakup:prefs:v2' },
  ),
)
