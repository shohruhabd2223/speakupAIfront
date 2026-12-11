import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Track } from '@/api/types'
import { Banner, Button, ButtonLink, Card, Icon, Progress, Spinner } from '@/components/ui'
import { useFormat } from '@/i18n/format'
import { isAnswered, isCorrect, isObjective, mockPlan, SKILLS, type Reply } from '@/lib/bank'
import { pad } from '@/lib/core'
import { progress, useProgress } from '@/store/progress'
import { QuestionCard, Stimulus } from '../bank/components'
import { useBank } from '../bank/useBank'
import { EDITION_NAMES } from './Exams'

export default function BankResult() {
  const { t } = useTranslation()
  const f = useFormat()
  const navigate = useNavigate()
  const params = useParams()
  const track: Track = params.track === 'CEFR' ? 'CEFR' : 'IELTS'
  const attempt = useProgress((d) => d.bankMocks[params.id ?? ''])
  const { data } = useBank(track)
  const [review, setReview] = useState<number | null>(null)
  const pages = useMemo(() => (data && attempt ? mockPlan(data, attempt.ed, attempt.slot) : null), [data, attempt])

  if (!attempt?.end) return <Banner tone="warning" action={<ButtonLink to={`/exams/${track}`} size="sm">{t('exams.title')}</ButtonLink>}>{t('exams.notFound')}</Banner>
  if (!pages) return <Spinner label={t('bank.loading')} />

  const totals = Object.fromEntries(SKILLS.map((s) => [s, { score: 0, total: 0 }]))
  const rows = pages.map(({ g, items }, j) => {
    const objective = isObjective(items[0])
    const score = items.filter((q) => (objective ? isCorrect(q, attempt.replies[q.id]?.value) : isAnswered(q, attempt.replies[q.id]))).length
    totals[g.skill].score += score
    totals[g.skill].total += items.length
    return { g, items, j, objective, score }
  })

  function retake() {
    progress.update((d) => {
      delete d.bankSlots[`${attempt!.ed}:${attempt!.slot}`]
    })
    navigate(`/exams/${track}/mock/${attempt!.ed}/${attempt!.slot}`)
  }

  if (review != null) {
    const page = pages[review]
    const patch = (id: string, p: Partial<Reply>) => progress.update((d) => (d.bankMocks[attempt!.id].replies[id] = { ...d.bankMocks[attempt!.id].replies[id], ...p }))
    return (
      <div className="bank-view">
        <button type="button" className="back-link" onClick={() => setReview(null)}><Icon name="back" /> {t('exams.backToResult')}</button>
        <div className="exam-bar"><b>{t('exams.reviewMode')}</b><span>{t('exams.page', { n: review + 1, total: pages.length })}</span></div>
        <div className="split">
          <div className="split-left"><Stimulus g={page.g} mode="review" /></div>
          <div className="split-right">
            {page.items.map((q, i) => (
              <QuestionCard key={q.id} q={q} g={page.g} index={i} mode="review" reply={attempt.replies[q.id] ?? {}} clipKey={`mock:${attempt.id}:${q.id}`} onChange={(p) => patch(q.id, p)} />
            ))}
            <div className="actions sticky-actions">
              {review > 0 ? <Button variant="ghost" icon="back" onClick={() => setReview(review - 1)}>{t('exams.prev')}</Button> : null}
              {review < pages.length - 1 ? <Button onClick={() => setReview(review + 1)}>{t('exams.nextPart')}</Button> : <Button onClick={() => setReview(null)}>{t('exams.backToResult')}</Button>}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <Link to={`/exams/${track}`} className="back-link"><Icon name="back" /> {t('exams.title')}</Link>
      <p className="eyebrow">{EDITION_NAMES[attempt.ed]} · {t('exams.variant', { n: pad(attempt.slot) })} · {f.dateTime(attempt.end)}</p>
      <h1>{t('exams.resultTitle')}</h1>
      <Banner tone="info">{t('exams.rawNote')}</Banner>
      <div className="skill-results">
        {SKILLS.map((s) => (
          <Card key={s} className="skill-result">
            <p className="eyebrow">{t(`skills.${s}`)}</p>
            <p className="stat-value">{totals[s].score} / {totals[s].total}</p>
            <Progress value={totals[s].score} max={totals[s].total || 1} label={t(`skills.${s}`)} tone={s === 'listening' || s === 'reading' ? 'success' : 'brand'} />
            <small className="muted">{s === 'listening' || s === 'reading' ? t('exams.correctAnswers') : t('exams.submittedAnswers')}</small>
          </Card>
        ))}
      </div>
      <Card>
        <h2>{t('exams.byPart')}</h2>
        <p className="muted">{t('exams.byPartHint')}</p>
        <ul className="result-rows">
          {rows.map((r) => (
            <li key={r.j}>
              <button type="button" onClick={() => setReview(r.j)}>
                <span>
                  <small>{t(`skills.${r.g.skill}`)} · {t('bank.part', { part: r.g.part })}</small>
                  <b lang="en">{r.g.title}</b>
                </span>
                <strong>{r.score} / {r.items.length}</strong>
                <Icon name="next" />
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <div className="actions">
        <ButtonLink to="/writing" variant="secondary" icon="pencil">{t('exams.toWriting')}</ButtonLink>
        <ButtonLink to="/mistakes" variant="secondary" icon="notebook">{t('nav.items.mistakes')}</ButtonLink>
        <Button icon="refresh" onClick={retake}>{t('exams.retake')}</Button>
      </div>
    </div>
  )
}
