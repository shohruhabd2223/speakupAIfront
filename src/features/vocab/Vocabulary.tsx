import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Empty, Field, Icon, PageHeader, Progress } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import { speak } from '@/lib/media'
import { isDue, schedule, type Grade } from '@/lib/srs'
import { addVocab, logActivity, progress, useProgress } from '@/store/progress'
import { usePrefs } from '@/store/prefs'

const GRADES: Grade[] = ['again', 'hard', 'good', 'easy']

export default function Vocabulary() {
  const { t } = useTranslation()
  const f = useFormat()
  const vocab = useProgress((d) => d.vocab)
  const slow = usePrefs((s) => s.slowSpeech)
  const due = useMemo(() => vocab.filter((v) => isDue(v)), [vocab])
  const [session, setSession] = useState<string[] | null>(null)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [term, setTerm] = useState('')
  const [example, setExample] = useState('')
  const [query, setQuery] = useState('')

  const card = session ? vocab.find((v) => v.id === session[index]) : undefined

  function grade(g: Grade) {
    if (!card || !session) return
    progress.update((d) => {
      const i = d.vocab.findIndex((v) => v.id === card.id)
      if (i >= 0) d.vocab[i] = schedule(d.vocab[i], g)
    })
    setRevealed(false)
    if (index + 1 >= session.length) {
      logActivity('vocab', { meta: String(session.length) })
      toast(t('vocab.sessionDone', { count: session.length }), 'success')
      setSession(null)
      setIndex(0)
    } else setIndex(index + 1)
  }

  function add(e: FormEvent) {
    e.preventDefault()
    if (!term.trim()) return
    addVocab(term.trim(), example.trim(), 'mistake')
    setTerm('')
    setExample('')
    toast(t('vocab.added'), 'success')
  }

  const filtered = vocab.filter((v) => !query || v.term.toLowerCase().includes(query.toLowerCase()))

  if (session && card) {
    return (
      <div className="narrow">
        <div className="test-top">
          <span>{t('vocab.cardOf', { n: index + 1, total: session.length })}</span>
          <Button variant="ghost" size="sm" onClick={() => setSession(null)}>{t('common.close')}</Button>
        </div>
        <Progress value={index} max={session.length} label={t('vocab.review')} />
        <Card className="flashcard">
          <Badge tone="neutral">{t(`vocab.source.${card.source}`)}</Badge>
          <h2 lang="en">{card.term}</h2>
          <button type="button" className="link-btn" onClick={() => speak(card.term, { rate: slow ? 0.7 : 0.9 })}><Icon name="speaker" /> {t('common.listen')}</button>
          {revealed ? (
            <div className="flashcard-back">
              <p className="quote" lang="en">{card.example || '—'}</p>
              {card.example ? <button type="button" className="link-btn small" onClick={() => speak(card.example, { rate: slow ? 0.75 : 0.95 })}><Icon name="speaker" /> {t('common.listen')}</button> : null}
              <p className="muted small">{t('vocab.selfCheck')}</p>
              <div className="grade-row">
                {GRADES.map((g) => (
                  <button key={g} type="button" className={`grade grade-${g}`} onClick={() => grade(g)}>
                    <b>{t(`vocab.grade.${g}`)}</b>
                    <small>{t(`vocab.gradeHint.${g}`)}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Button size="lg" onClick={() => setRevealed(true)}>{t('vocab.show')}</Button>
          )}
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader eyebrow={t('vocab.eyebrow')} title={t('vocab.title')} lead={t('vocab.lead')} />
      <div className="grid-2">
        <Card className="review-card">
          <span className="iconbox big"><Icon name="cards" /></span>
          <h2>{due.length ? t('vocab.dueTitle', { count: due.length }) : t('vocab.noneDue')}</h2>
          <p className="muted">{t('vocab.method')}</p>
          <Button size="lg" icon="play" disabled={!due.length} onClick={() => { setSession(due.slice(0, 20).map((v) => v.id)); setIndex(0); setRevealed(false) }}>
            {t('vocab.start')}
          </Button>
        </Card>
        <Card>
          <h3>{t('vocab.addTitle')}</h3>
          <form onSubmit={add} className="stack">
            <Field label={t('vocab.term')}><input lang="en" value={term} onChange={(e) => setTerm(e.target.value)} maxLength={80} /></Field>
            <Field label={t('vocab.example')} hint={t('vocab.exampleHint')}><input lang="en" value={example} onChange={(e) => setExample(e.target.value)} maxLength={200} /></Field>
            <Button type="submit" icon="plus" disabled={!term.trim()}>{t('vocab.add')}</Button>
          </form>
        </Card>
      </div>
      <Card>
        <div className="card-head">
          <h2>{t('vocab.all', { count: vocab.length })}</h2>
          <input className="search" type="search" placeholder={t('vocab.search')} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t('vocab.search')} />
        </div>
        {filtered.length ? (
          <ul className="word-list">
            {filtered.map((v) => (
              <li key={v.id}>
                <div>
                  <b lang="en">{v.term}</b>
                  <small lang="en">{v.example}</small>
                </div>
                <Badge tone="neutral">{t(`vocab.source.${v.source}`)}</Badge>
                <span className="muted small">{isDue(v) ? t('vocab.dueNow') : t('vocab.nextOn', { date: f.shortDate(v.nextReviewAt) })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="cards" title={t('vocab.empty')} />
        )}
      </Card>
    </div>
  )
}
