import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Lang, Track } from '@/api/types'
import { Badge, Button, Card, Empty, Icon, PageHeader, Segmented, Stat } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { GUIDES } from '@/data/guides'
import { LESSONS } from '@/data/lessons'
import { useFormat } from '@/i18n/format'
import { cx } from '@/lib/core'
import { normalAnswer } from '@/lib/text'
import { progress, useProgress, type Mistake } from '@/store/progress'

/** Explanations from lessons and guides follow the interface language; bank explanations are exercise content (English). */
function explanationOf(m: Mistake, lang: Lang): { text: string; english: boolean } {
  const [kind, a, b] = m.explanation.split(':')
  if (kind === 'lesson' && (a === 'IELTS' || a === 'CEFR')) return { text: LESSONS[a][Number(b)]?.feedback[lang] ?? '', english: false }
  if (kind === 'guide') {
    const guide = Object.values(GUIDES).flat().find((g) => g.id === a)
    return { text: guide?.questions?.[Number(b)]?.explanation[lang] ?? '', english: false }
  }
  return { text: m.explanation, english: true }
}

function MistakeCard({ m, lang }: { m: Mistake; lang: Lang }) {
  const { t } = useTranslation()
  const f = useFormat()
  const [retry, setRetry] = useState<string | null>(null)
  const [text, setText] = useState('')
  const exp = explanationOf(m, lang)
  const correctList = m.correct.split(' / ').map(normalAnswer)

  function check(value: string) {
    const ok = correctList.includes(normalAnswer(value))
    setRetry(value)
    progress.update((d) => {
      const x = d.mistakes.find((y) => y.id === m.id)
      if (!x) return
      x.retries++
      if (ok) x.status = 'mastered'
    })
    toast(ok ? t('mistakes.fixed') : t('mistakes.notYet'), ok ? 'success' : 'warning')
  }

  return (
    <Card as="article" className={cx('mistake', m.status === 'mastered' && 'is-mastered')}>
      <div className="row-between">
        <div className="chips">
          <Badge tone="neutral">{m.track}</Badge>
          <Badge tone="neutral">{t(`skills.${m.skill.toLowerCase()}` as never, { defaultValue: m.skill })}</Badge>
          <Badge tone="info">{t(`mistakes.source.${m.source}`)}</Badge>
        </div>
        <span className="muted small">{f.shortDate(m.createdAt)}</span>
      </div>
      <p className="q-text" lang="en">{m.question}</p>
      <div className="answer-compare">
        <span className="bad"><Icon name="x" /> <span lang="en">{m.selected || '—'}</span></span>
        {m.status === 'mastered' || retry ? <span className="ok"><Icon name="check" /> <span lang="en">{m.correct}</span></span> : null}
      </div>
      {exp.text && (m.status === 'mastered' || retry) ? <p className="explanation" lang={exp.english ? 'en' : undefined}>{exp.text}</p> : null}
      {m.status === 'open' ? (
        m.choices?.length ? (
          <div className="options compact">
            {m.choices.map((c) => (
              <button key={c} type="button" className={cx('option', retry === c && (correctList.includes(normalAnswer(c)) ? 'is-answer' : 'is-wrong'))} onClick={() => check(c)} lang="en">{c}</button>
            ))}
          </div>
        ) : (
          <div className="inline-form">
            <input lang="en" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('mistakes.tryAgain')} aria-label={t('mistakes.tryAgain')} />
            <Button size="sm" onClick={() => check(text)} disabled={!text.trim()}>{t('bank.check')}</Button>
          </div>
        )
      ) : (
        <Badge tone="success" icon="check">{t('mistakes.mastered')}</Badge>
      )}
    </Card>
  )
}

export default function Mistakes() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const mistakes = useProgress((d) => d.mistakes)
  const [status, setStatus] = useState<'open' | 'mastered'>('open')
  const list = mistakes.filter((m) => m.status === status)
  // Lesson mistakes keep a topic slug; show the lesson title in the interface language instead.
  const topicOf = (m: (typeof mistakes)[number]) => {
    const [kind, track, id] = m.explanation.split(':')
    const lesson = kind === 'lesson' ? LESSONS[track as Track]?.[Number(id)] : undefined
    return lesson ? { text: lesson.title[lang], en: false } : { text: m.topic, en: true }
  }
  const topics = Object.entries(mistakes.filter((m) => m.status === 'open').reduce<Record<string, { n: number; en: boolean }>>((acc, m) => {
    const tp = topicOf(m)
    return { ...acc, [tp.text]: { n: (acc[tp.text]?.n ?? 0) + 1, en: tp.en } }
  }, {})).sort((a, b) => b[1].n - a[1].n)

  return (
    <div>
      <PageHeader eyebrow={t('mistakes.eyebrow')} title={t('mistakes.title')} lead={t('mistakes.lead')} />
      <div className="grid-3">
        <Card><Stat icon="notebook" label={t('mistakes.open')} value={mistakes.filter((m) => m.status === 'open').length} /></Card>
        <Card><Stat icon="check" label={t('mistakes.masteredCount')} value={mistakes.filter((m) => m.status === 'mastered').length} /></Card>
        <Card><Stat icon="target" label={t('mistakes.topTopic')} value={<span lang={topics[0]?.[1].en ? 'en' : undefined} className="small-value">{topics[0]?.[0] ?? '—'}</span>} /></Card>
      </div>
      <Segmented label={t('mistakes.title')} value={status} onChange={setStatus} options={[{ value: 'open', label: t('mistakes.toReview') }, { value: 'mastered', label: t('mistakes.mastered') }]} />
      {list.length ? (
        <div className="mistake-list">{list.map((m) => <MistakeCard key={m.id} m={m} lang={lang} />)}</div>
      ) : (
        <Empty icon="notebook" title={status === 'open' ? t('mistakes.emptyOpen') : t('mistakes.emptyMastered')}>{t('mistakes.emptyHint')}</Empty>
      )}
    </div>
  )
}
