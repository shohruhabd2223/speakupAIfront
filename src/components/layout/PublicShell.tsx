import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Spinner } from '@/components/ui'
import { Brand } from './Brand'
import { LanguageSwitcher } from './LanguageSwitcher'

export function PublicShell() {
  const { t } = useTranslation()
  return (
    <div className="public">
      <header className="public-top">
        <Brand />
        <LanguageSwitcher />
      </header>
      <main className="public-main" id="main">
        <Suspense fallback={<Spinner label={t('common.loading')} />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="public-foot">
        <span>© 2026 SpeakUp AI</span>
        <span>{t('legal.ieltsTrademark')}</span>
      </footer>
    </div>
  )
}
