import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Track } from '@/api/types'
import { Badge, Banner, Button, ButtonLink, Card, Empty, Field, Icon, PageHeader, Progress, Segmented, Spinner } from '@/components/ui'
import { matches, SKILLS, type Edition, type Skill } from '@/lib/bank'
import { cx } from '@/lib/core'
import { useProgress } from '@/store/progress'
import { useRequiredUser } from '@/store/session'
import { useBank } from './useBank'

const PAGE = 9

export default function Bank() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useRequiredUser()
  const params = useParams()
  const track: Track = params.track === 'CEFR' ? 'CEFR' : params.track === 'IELTS' ? 'IELTS' : user.track
  const { data, error, retry } = useBank(track)
  const done = useProgress((d) => d.bankDone[track]) ?? {}
  const [skill, setSkill] = useState<Skill>('listening')
  const [part, setPart] = useState('')
  const [edition, setEdition] = useState<Edition | ''>('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const eligible = useMemo(() => (data ? data.groups.filter((g) => g.skill === skill && matches(g, edition)) : []), [data, skill, edition])
  const parts = useMemo(() => [...new Set(eligible.map((g) => g.part))].sort((a, b) => parseFloat(a) - parseFloat(b)), [eligible])
  const filtered = eligible.filter((g) => (!part || g.part === part) && (!query.trim() || [g.title, ...g.items.map((q) => q.prompt)].some((s) => s.toLowerCase().includes(query.trim().toLowerCase()))))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const current = Math.min(page, pages)
  const doneCount = Object.keys(done).length

  return (
    <div>
      <PageHeader
        eyebrow={t('bank.eyebrow', { track })}
        title={t('bank.title')}
        lead={t('bank.lead')}
        actions={
          <>
            <Segmented label={t('plan.track')} value={track} onChange={(v) => { navigate(`/bank/${v}`); setPart(''); setPage(1) }} options={[{ value: 'IELTS', label: 'IELTS' }, { value: 'CEFR', label: 'CEFR' }]} />
            <ButtonLink to={`/exams/${track}`} variant="secondary" icon="exam">{t('bank.mocks')}</ButtonLink>
          </>
        }
      />
      {error ? <Banner tone="danger" action={<Button size="sm" onClick={retry}>{t('common.retry')}</Button>}>{t('bank.loadError')}</Banner> : null}
      {!data && !error ? <Spinner label={t('bank.loading')} /> : null}
      {data ? (
        <>
          <Card className="course-progress">
            <div className="row-between">
              <b>{t('bank.done', { done: doneCount, total: data.count })}</b>
              <span className="muted">{Math.round((doneCount / data.count) * 100)}%</span>
            </div>
            <Progress value={doneCount} max={data.count} label={t('bank.title')} tone="success" />
          </Card>
          <div className="skill-tabs" role="tablist">
            {SKILLS.map((s) => {
              const n = data.groups.filter((g) => g.skill === s).reduce((sum, g) => sum + g.items.length, 0)
              return (
                <button key={s} type="button" role="tab" aria-selected={skill === s} className={cx('skill-tab', skill === s && 'is-active')} onClick={() => { setSkill(s); setPart(''); setPage(1) }}>
                  <Icon name={{ listening: 'headphones', reading: 'book', writing: 'pencil', speaking: 'mic' }[s]} />
                  <span>{t(`skills.${s}`)}</span>
                  <b>{n}</b>
                </button>
              )
            })}
          </div>
          <div className="filters">
            <Field label={t('bank.partFilter')}>
              <select value={part} onChange={(e) => { setPart(e.target.value); setPage(1) }}>
                <option value="">{t('bank.allParts')}</option>
                {parts.map((p) => <option key={p} value={p}>{t('bank.part', { part: p })}</option>)}
              </select>
            </Field>
            {track === 'IELTS' ? (
              <Field label={t('bank.edition')}>
                <select value={edition} onChange={(e) => { setEdition(e.target.value as Edition | ''); setPage(1) }}>
                  <option value="">{t('bank.bothEditions')}</option>
                  <option value="academic">Academic</option>
                  <option value="general">General Training</option>
                </select>
              </Field>
            ) : null}
            <Field label={t('bank.search')}>
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder={t('bank.searchHint')} />
            </Field>
          </div>
          {filtered.length ? (
            <div className="group-grid">
              {filtered.slice((current - 1) * PAGE, current * PAGE).map((g) => {
                const n = g.items.filter((q) => done[q.id]).length
                return (
                  <Link key={g.id} to={`/bank/${track}/group/${g.id}`} className={cx('group-card', n === g.items.length && 'is-done')}>
                    <div className="row-between">
                      <Badge tone="neutral">{t('bank.part', { part: g.part })}</Badge>
                      {g.variant !== 'shared' ? <Badge tone="info">{g.variant === 'academic' ? 'Academic' : g.variant === 'general' ? 'General' : 'Multilevel'}</Badge> : null}
                    </div>
                    <h3 lang="en">{g.title}</h3>
                    <p className="muted small">{t('bank.setNo', { n: g.set })} · {t('bank.items', { count: g.items.length })}</p>
                    <Progress value={n} max={g.items.length} label={g.title} tone="success" />
                  </Link>
                )
              })}
            </div>
          ) : (
            <Empty icon="search" title={t('bank.nothing')} />
          )}
          {pages > 1 ? (
            <div className="pager">
              <Button variant="ghost" size="sm" icon="back" disabled={current <= 1} onClick={() => setPage(current - 1)}>{t('common.back')}</Button>
              <span>{current} / {pages}</span>
              <Button variant="ghost" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>{t('common.next')} <Icon name="next" /></Button>
            </div>
          ) : null}
          <p className="muted small">{t('bank.credit')} <Link to={`/guides/${track === 'CEFR' ? 'multi' : 'academic'}`} className="link">{t('bank.officialFormats')}</Link></p>
        </>
      ) : null}
    </div>
  )
}
