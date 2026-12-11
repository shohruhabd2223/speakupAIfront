import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { Lang } from '@/api/types'
import { usePrefs } from '@/store/prefs'
import en from './locales/en'
import ru from './locales/ru'
import uz from './locales/uz'

export const LANGUAGES: { code: Lang; label: string; short: string }[] = [
  { code: 'uz', label: 'O‘zbekcha', short: 'UZ' },
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'en', label: 'English', short: 'EN' },
]

const initial = usePrefs.getState().lang

// No fallback language: a missing key must never silently show another language.
// Completeness is enforced by TypeScript (uz and ru are typed against en).
void i18n.use(initReactI18next).init({
  resources: { uz: { translation: uz }, ru: { translation: ru }, en: { translation: en } },
  lng: initial,
  fallbackLng: false,
  interpolation: { escapeValue: false },
  returnNull: false,
})

const applyDocumentLang = (lng: string) => {
  document.documentElement.lang = lng
  document.title = i18n.t('meta.title')
}
applyDocumentLang(initial)
i18n.on('languageChanged', applyDocumentLang)

usePrefs.subscribe((state, prev) => {
  if (state.lang !== prev.lang) void i18n.changeLanguage(state.lang)
})

export default i18n
