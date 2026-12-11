import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Track } from '@/api/types'
import { Banner, Button, ButtonLink, Icon, Spinner } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { isAnswered, type Reply } from '@/lib/bank'
import { uid } from '@/lib/core'
import { logActivity, progress, useProgress } from '@/store/progress'
import { QuestionCard, Stimulus } from './components'
import { logBankResponse, markDone } from './log'
import { useBank } from './useBank'

export default function BankGroupView() {
  const { t } = useTranslation()
  const params = useParams()
  const track: Track = params.track === 'CEFR' ? 'CEFR' : 'IELTS'
  const { data, error, retry } = useBank(track)
  const g = data?.byId.get(params.id ?? '')
  const state = useProgress((d) => (g ? d.bankPractice[g.id] : undefined))
  const replies = state?.replies ?? {}
  const sameSkill = useMemo(() => (data && g ? data.groups.filter((x) => x.skill === g.skill && x.variant === g.variant) : []), [data, g])
  const next = g ? sameSkill[sameSkill.indexOf(g) + 1] : undefined

  if (error) return <Banner tone="danger" action={<Button size="sm" onClick={retry}>{t('common.retry')}</Button>}>{t('bank.loadError')}</Banner>
  if (!data) return <Spinner label={t('bank.loading')} />
  if (!g) return <Banner tone="warning" action={<ButtonLink to={`/bank/${track}`} size="sm">{t('bank.title')}</ButtonLink>}>{t('bank.notFound')}</Banner>

  const patch = (id: string, p: Partial<Reply>) =>
    progress.update((d) => {
      const s = (d.bankPractice[g.id] ??= { id: uid(), replies: {} })
      s.replies[id] = { ...s.replies[id], ...p }
    })

  function check(ids: string[]) {
    const items = g!.items.filter((q) => ids.includes(q.id) && isAnswered(q, replies[q.id]) && !replies[q.id]?.checked)
    if (!items.length) {
      toast(t('bank.nothingToCheck'), 'warning')
      return
    }
    items.forEach((q) => {
      patch(q.id, { checked: true })
      logBankResponse(track, g!, q, replies[q.id] ?? {})
    })
    markDone(track, items)
    logActivity('bank', { meta: g!.id, speakingSec: g!.skill === 'speaking' ? 60 * items.length : 0 })
    toast(t('bank.checked', { count: items.length }), 'success')
  }

  return (
    <div className="bank-view">
      <Link to={`/bank/${track}`} className="back-link"><Icon name="back" /> {t('bank.title')}</Link>
      <p className="eyebrow">{track} · {t('bank.setNo', { n: g.set })}</p>
      <div className="split">
        <div className="split-left"><Stimulus g={g} mode="practice" /></div>
        <div className="split-right">
          {g.items.map((q, i) => (
            <QuestionCard
              key={q.id}
              q={q}
              g={g}
              index={i}
              mode="practice"
              reply={replies[q.id] ?? {}}
              clipKey={`bank:practice:${g.id}:${q.id}`}
              onChange={(p) => patch(q.id, p)}
              onCheck={() => check([q.id])}
              onRedo={() => patch(q.id, { checked: false, aiReview: undefined })}
            />
          ))}
          <div className="actions sticky-actions">
            <Button icon="check" onClick={() => check(g.items.map((q) => q.id))}>{t('bank.checkAll')}</Button>
            {next ? <ButtonLink to={`/bank/${track}/group/${next.id}`} variant="secondary">{t('bank.nextSet')} <Icon name="next" /></ButtonLink> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
