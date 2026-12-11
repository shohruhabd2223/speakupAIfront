import { useTranslation } from 'react-i18next'
import { ButtonLink, Empty } from '@/components/ui'

export default function NotFound() {
  const { t } = useTranslation()
  return <Empty icon="search" title={t('notFound.title')} action={<ButtonLink to="/" icon="home">{t('nav.items.home')}</ButtonLink>}>{t('notFound.text')}</Empty>
}
