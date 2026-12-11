import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Lang, Lesson, LessonCheck, Track } from '@/api/types'
import { Badge, Banner, Button, ButtonLink, Card, Icon, Spinner } from '@/components/ui'
import { LESSONS } from '@/data/lessons'
import { cx } from '@/lib/core'
import { speak } from '@/lib/media'
import { addMistake, logActivity, progress } from '@/store/progress'
import { usePrefs } from '@/store/prefs'

export default function LessonView() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const navigate = useNavigate()
  const params = useParams()
  const track: Track = params.track === 'CEFR' ? 'CEFR' : 'IELTS'
  const id = Math.max(0, Math.min(LESSONS[track].length - 1, Number(params.id) || 0))
  const slow = usePrefs((s) => s.slowSpeech)
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [error, setError] = useState(false)
  const [choice, setChoice] = useState<number | null>(null)
  const [result, setResult] = useState<LessonCheck | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    setLesson(null)
    setResult(null)
    setChoice(null)
    setError(false)
    api.lessons.get(track, id, lang).then((l) => live && setLesson(l)).catch(() => live && setError(true))
    return () => {
      live = false
    }
  }, [track, id, lang])

  async function check(i: number) {
    if (!lesson || busy) return
    setChoice(i)
    setBusy(true)
    try {
      const res = await api.lessons.check(track, id, i, lang)
      setResult(res)
      if (res.correct) {
        progress.update((d) => (d.lessonsDone[`${track}-${id}`] = true))
        logActivity('lesson', { meta: `${track}-${id}` })
      } else {
        addMistake({
          track,
          skill: LESSONS[track][id].label.en.split(' · ')[0],
          source: 'lesson',
          questionId: `lesson-${track}-${id}`,
          question: lesson.question,
          choices: lesson.choices,
          selected: lesson.choices[i],
          correct: lesson.choices[res.correctChoice ?? LESSONS[track][id].correct],
          explanation: `lesson:${track}:${id}`,
          topic: LESSONS[track][id].topic,
        })
      }
    } finally {
      setBusy(false)
    }
  }

  if (error) return <Banner tone="danger" action={<Button size="sm" onClick={() => navigate(0)}>{t('common.retry')}</Button>}>{t('lessons.loadError')}</Banner>
  if (!lesson) return <Spinner label={t('common.loading')} />

  const hasNext = id + 1 < LESSONS[track].length
  return (
    <div className="narrow">
      <Link to="/lessons" className="back-link"><Icon name="back" /> {t('lessons.all')}</Link>
      <Card className="lesson">
        <div className="row-between">
          <Badge tone="brand">{lesson.label}</Badge>
          <span className="muted small">{t('lessons.counter', { n: id + 1, total: LESSONS[track].length })}</span>
        </div>
        <h1>{lesson.title}</h1>
        <p className="lead">{lesson.explanation}</p>
        <figure className="example">
          <figcaption>{t('lessons.example')}</figcaption>
          <blockquote lang="en">{lesson.sample}</blockquote>
          <button type="button" className="link-btn small" onClick={() => speak(lesson.sample, { rate: slow ? 0.75 : 0.95 })}>
            <Icon name="speaker" /> {t('common.listen')}
          </button>
        </figure>
        <h2 className="lesson-question" lang="en">{lesson.question}</h2>
        <div className="options">
          {lesson.choices.map((c, i) => {
            const state = result && choice === i ? (result.correct ? 'is-correct' : 'is-wrong') : result && !result.correct && result.correctChoice === i ? 'is-answer' : ''
            return (
              <button key={c} type="button" className={cx('option', choice === i && 'is-selected', state)} disabled={busy || result?.correct} onClick={() => check(i)} lang="en">
                <span className="option-key">{String.fromCharCode(65 + i)}</span>
                {c}
              </button>
            )
          })}
        </div>
        {result ? (
          <Banner tone={result.correct ? 'success' : 'warning'} title={result.correct ? t('lessons.correct') : t('lessons.wrong')}>
            {result.feedback}
            {!result.correct ? <p className="small">{t('lessons.savedToMistakes')}</p> : null}
          </Banner>
        ) : null}
        <div className="actions end">
          {result && !result.correct ? <Button variant="secondary" icon="refresh" onClick={() => { setResult(null); setChoice(null) }}>{t('common.retry')}</Button> : null}
          {result?.correct && hasNext ? <ButtonLink to={`/lessons/${track}/${id + 1}`} icon="next">{t('lessons.nextLesson')}</ButtonLink> : null}
          {result?.correct && !hasNext ? <ButtonLink to="/lessons">{t('lessons.backToCourse')}</ButtonLink> : null}
        </div>
      </Card>
    </div>
  )
}
