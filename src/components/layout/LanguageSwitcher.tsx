import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui'
import { LANGUAGES } from '@/i18n'
import { api } from '@/api'
import { usePrefs } from '@/store/prefs'
import { useSession } from '@/store/session'
import { cx } from '@/lib/core'

/** One choice switches the whole interface; nothing else changes language (exercise content stays English). */
export function LanguageSwitcher({ inline }: { inline?: boolean }) {
  const { t } = useTranslation()
  const lang = usePrefs((s) => s.lang)
  const setLang = usePrefs((s) => s.setLang)
  const user = useSession((s) => s.session?.user)
  const setUser = useSession((s) => s.setUser)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const choose = (code: (typeof LANGUAGES)[number]['code']) => {
    setLang(code)
    setOpen(false)
    if (user?.onboarded) void api.profile.update({ uiLang: code }).then(setUser).catch(() => {})
  }

  if (inline) {
    return (
      <div className="lang-inline" role="radiogroup" aria-label={t('lang.label')}>
        {LANGUAGES.map((l) => (
          <button key={l.code} type="button" role="radio" aria-checked={l.code === lang} className={cx(l.code === lang && 'is-active')} onClick={() => choose(l.code)} lang={l.code}>
            {l.label}
          </button>
        ))}
      </div>
    )
  }

  const current = LANGUAGES.find((l) => l.code === lang)!
  return (
    <div className="lang-switch" ref={ref}>
      <button type="button" className="chip chip-lang" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label={t('lang.label')}>
        <Icon name="globe" /> {current.short}
      </button>
      {open ? (
        <ul className="menu" role="listbox" aria-label={t('lang.label')}>
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <button type="button" role="option" aria-selected={l.code === lang} lang={l.code} onClick={() => choose(l.code)}>
                <span className="menu-short">{l.short}</span>
                {l.label}
                {l.code === lang ? <Icon name="check" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
