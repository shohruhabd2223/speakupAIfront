import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Lang } from '@/api/types'
import { AiReviewView, Banner, Button, Card, Icon, Progress, Spinner, Tabs } from '@/components/ui'
import { Recorder } from '@/components/media/Recorder'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import type { Edition } from '@/lib/bank'
import { now, uid } from '@/lib/core'
import { clip, speak, toWav } from '@/lib/media'
import { normalAnswer, wordCount } from '@/lib/text'
import { logActivity, progress, useProgress, type OfficialAttempt, type OfficialSkill } from '@/store/progress'
import { usePrefs } from '@/store/prefs'
import { EDITION_NAMES } from './Exams'
import { errorMessage } from '@/lib/errors'
import { asset } from '@/lib/asset'

interface Objective { url: string; locator: string; count: number; answerDigests: string[][] | null; archive?: string; paperId?: string }
interface OpenTask { part: string; page: number; locator: string; minWords?: number; maxWords?: number; weight?: number; gradingContext: string }
interface Paper {
  name: string
  provider: string
  version: string
  listening: Objective
  reading: Objective
  writing: { url: string; locator: string; tasks: OpenTask[] }
  speaking: { url: string; locator: string; tasks: OpenTask[] }
}

const SKILLS: OfficialSkill[] = ['listening', 'reading', 'writing', 'speaking']
let papersCache: Promise<Record<Edition, Paper>> | null = null
const loadPapers = () => (papersCache ??= fetch(asset('data/official/papers.json')).then((r) => {
  if (!r.ok) throw new Error('papers')
  return r.json()
}))

async function digest(v: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalAnswer(v)))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

type Scores = Partial<Record<'listening' | 'reading', { right: number; total: number; rows: { answer: string; correct: boolean }[] } | null>>

export default function OfficialMock() {
  const { t, i18n } = useTranslation()
  const f = useFormat()
  const navigate = useNavigate()
  const params = useParams()
  const edition = (['academic', 'general', 'multi'].includes(params.edition ?? '') ? params.edition : 'academic') as Edition
  const slow = usePrefs((s) => s.slowSpeech)
  const draftId = useProgress((d) => d.officialDraft[edition])
  const attempt = useProgress((d) => d.official[params.attemptId ?? draftId ?? ''])
  const [papers, setPapers] = useState<Record<Edition, Paper> | null>(null)
  const [failed, setFailed] = useState(false)
  const [scores, setScores] = useState<Scores>({})
  const [busy, setBusy] = useState<'writing' | 'speaking' | null>(null)
  const [missing, setMissing] = useState<number | null>(null)

  useEffect(() => {
    loadPapers().then(setPapers).catch(() => setFailed(true))
  }, [])

  const paper = papers?.[edition]
  const valid = attempt && paper && attempt.paperVersion === paper.version ? attempt : undefined

  useEffect(() => {
    if (!valid?.end || !paper) return
    let live = true
    ;(async () => {
      const out: Scores = {}
      for (const s of ['listening', 'reading'] as const) {
        const key = paper[s].answerDigests ?? valid.uzKeys?.[s]
        if (!key || key.length !== paper[s].count) {
          out[s] = null
          continue
        }
        const rows = await Promise.all(valid.answers[s].map(async (answer, i) => ({ answer, correct: key[i].includes(await digest(answer)) })))
        out[s] = { right: rows.filter((r) => r.correct).length, total: rows.length, rows }
      }
      if (live) setScores(out)
    })()
    return () => {
      live = false
    }
  }, [valid, paper])

  if (failed) return <Banner tone="danger">{t('official.loadError')}</Banner>
  if (!paper) return <Spinner label={t('common.loading')} />

  const update = (fn: (a: OfficialAttempt) => void) => valid && progress.update((d) => fn(d.official[valid.id]))
  const tabs = <Tabs items={(edition === 'multi' ? ['multi'] : ['academic', 'general']).map((e) => ({ to: `/exams/official/${e}`, label: EDITION_NAMES[e as Edition] }))} />

  function start() {
    const id = uid()
    const a: OfficialAttempt = {
      id,
      edition,
      paperVersion: paper!.version,
      step: 0,
      start: now(),
      answers: { listening: Array(paper!.listening.count).fill(''), reading: Array(paper!.reading.count).fill(''), writing: paper!.writing.tasks.map(() => ''), speaking: paper!.speaking.tasks.map(() => '') },
      recorded: {},
      reviews: {},
      errors: {},
      consent: true,
    }
    progress.update((d) => {
      d.official[id] = a
      d.officialDraft[edition] = id
    })
  }

  async function runReview(skill: 'writing' | 'speaking') {
    if (!valid) return
    setBusy(skill)
    try {
      const tasks = await Promise.all(
        paper![skill].tasks.map(async (task, i) => {
          let audio: Blob | null = null
          if (skill === 'speaking' && valid.recorded[i]) {
            const blob = await clip(`official:${valid.id}:${i}`)
            if (blob) audio = await toWav(blob).catch(() => null)
          }
          return { part: task.part, prompt: task.gradingContext, text: valid.answers[skill][i], minWords: task.minWords, maxWords: task.maxWords, weight: task.weight, audio }
        }),
      )
      const review = await api.review.evaluate({ skill, scale: edition === 'multi' ? 'cefr' : 'ielts', lang: i18n.language as Lang, tasks })
      update((a) => {
        a.reviews[skill] = review
        delete a.errors[skill]
      })
    } catch (e) {
      update((a) => (a.errors[skill] = 'failed'))
      toast(errorMessage(t, e, 'official.aiError'), 'danger')
    } finally {
      setBusy(null)
    }
  }

  async function uploadKey(file: File) {
    try {
      const obj = JSON.parse(await file.text())
      if (obj.paperId !== 'Ingliz_Multi_V1') throw new Error()
      const keys = {} as Record<'listening' | 'reading', string[][]>
      for (const s of ['listening', 'reading'] as const) {
        if (!Array.isArray(obj[s]) || obj[s].length !== 35) throw new Error()
        keys[s] = await Promise.all((obj[s] as string[][]).map((row) => {
          if (!Array.isArray(row) || !row.length || !row.every((v) => typeof v === 'string' && v.trim())) throw new Error()
          return Promise.all(row.map(digest))
        }))
      }
      update((a) => (a.uzKeys = keys))
      toast(t('official.keyLoaded'), 'success')
    } catch {
      toast(t('official.keyInvalid'), 'danger')
    }
  }

  // ---------- Intro ----------
  if (!valid) {
    return (
      <div className="narrow">
        <Link to={`/exams/${edition === 'multi' ? 'CEFR' : 'IELTS'}`} className="back-link"><Icon name="back" /> {t('exams.title')}</Link>
        <p className="eyebrow">{t('official.eyebrow')}</p>
        <h1>{t('official.title')}</h1>
        {tabs}
        <Card>
          <h2>{paper.name}</h2>
          <p>{t('official.lead', { provider: paper.provider })}</p>
          <div className="skill-stats">
            {SKILLS.map((s) => (
              <div key={s}><b>{s === 'listening' || s === 'reading' ? paper[s].count : paper[s].tasks.length}</b><span>{t(`skills.${s}`)}</span></div>
            ))}
          </div>
          <Banner tone="info">{t('official.howItWorks')}</Banner>
          {edition === 'multi' ? <Banner tone="warning">{t('official.keyPending')}</Banner> : null}
          <Button size="lg" icon="play" onClick={start}>{t('exams.begin')}</Button>
        </Card>
      </div>
    )
  }

  // ---------- Result ----------
  if (valid.end) {
    return (
      <div>
        <Link to={`/exams/${edition === 'multi' ? 'CEFR' : 'IELTS'}`} className="back-link"><Icon name="back" /> {t('exams.title')}</Link>
        <p className="eyebrow">{paper.name} · {f.dateTime(valid.end)}</p>
        <h1>{t('exams.resultTitle')}</h1>
        <Banner tone="info">{t('official.resultNote')}</Banner>
        <div className="grid-2">
          {(['listening', 'reading'] as const).map((s) => {
            const sc = scores[s]
            return (
              <Card key={s}>
                <h2>{t(`skills.${s}`)}</h2>
                {sc ? (
                  <>
                    <p className="stat-value">{t('official.correct', { right: sc.right, total: sc.total })}</p>
                    <details>
                      <summary>{t('official.myAnswers')}</summary>
                      <ol className="answer-list">{sc.rows.map((r, i) => <li key={i} className={r.correct ? 'ok' : 'bad'}><span lang="en">{r.answer || '—'}</span> {r.correct ? <Icon name="check" /> : <Icon name="x" />}</li>)}</ol>
                      <a href={paper[s].url} target="_blank" rel="noopener noreferrer" className="link">{t('official.sourceKey')} <Icon name="external" /></a>
                    </details>
                  </>
                ) : (
                  <p className="muted">{t('official.keyWaiting', { count: paper[s].count })}</p>
                )}
              </Card>
            )
          })}
          {(['writing', 'speaking'] as const).map((s) => (
            <Card key={s}>
              <h2>{t(`skills.${s}`)}</h2>
              {valid.reviews[s] ? (
                <AiReviewView review={valid.reviews[s]!} />
              ) : (
                <>
                  <p className="muted">{t('official.notReviewed')}</p>
                  <Button icon="sparkle" loading={busy === s} onClick={() => runReview(s)}>{t('official.reviewWithAi')}</Button>
                </>
              )}
            </Card>
          ))}
        </div>
        {edition === 'multi' && !scores.reading ? (
          <Card>
            <h3>{t('official.uploadKey')}</h3>
            <p className="muted">{t('official.uploadKeyHint')}</p>
            <input type="file" accept=".json,application/json" onChange={(e) => e.target.files?.[0] && uploadKey(e.target.files[0])} />
          </Card>
        ) : null}
        <div className="actions">
          <Button variant="secondary" icon="refresh" onClick={() => { progress.update((d) => delete d.officialDraft[edition]); navigate(`/exams/official/${edition}`, { replace: true }) }}>{t('exams.retake')}</Button>
        </div>
      </div>
    )
  }

  // ---------- Sections ----------
  const skill = SKILLS[valid.step]
  const open = skill === 'writing' || skill === 'speaking'
  const section = paper[skill]
  const answers = valid.answers[skill]

  function next() {
    const missingIndex = answers.findIndex((v, i) => !v.trim() && !(skill === 'speaking' && valid!.recorded[i]))
    if (missingIndex !== -1) {
      setMissing(missingIndex)
      return
    }
    setMissing(null)
    if (skill !== 'speaking') {
      update((a) => (a.step += 1))
      window.scrollTo(0, 0)
      return
    }
    update((a) => (a.end = now()))
    logActivity('official', { meta: edition, speakingSec: 4 * 60 })
    if (valid!.consent) void runReview('writing').then(() => runReview('speaking'))
  }

  return (
    <div className="narrow wide">
      <p className="eyebrow">{paper.name} · {valid.step + 1} / 4</p>
      <h1>{t(`skills.${skill}`)}</h1>
      <Progress value={valid.step + 1} max={4} label={t('exams.progress')} />
      <Card className="source-card">
        <div>
          <p className="eyebrow">{paper.provider} · {t('official.sample')}</p>
          <p lang="en">{section.locator}</p>
        </div>
        <a className="btn btn-secondary btn-md" href={section.url} target="_blank" rel="noopener noreferrer"><Icon name="external" /> {t('official.openSource')}</a>
      </Card>
      <p className="muted">{t('official.enterInOrder')}</p>
      {!open ? (
        <div className="short-grid">
          {answers.map((v, i) => (
            <label key={i} className={`short-field${missing === i ? ' has-error' : ''}`}>
              <span>{i + 1}</span>
              <input lang="en" value={v} maxLength={160} autoComplete="off" onChange={(e) => update((a) => (a.answers[skill][i] = e.target.value))} />
            </label>
          ))}
        </div>
      ) : (
        (skill === 'writing' ? paper.writing.tasks : paper.speaking.tasks).map((task, i) => (
          <Card key={task.part} className="question">
            <p className="eyebrow">{task.locator} · {t('official.pdfPage', { n: task.page })}</p>
            <p lang="en">{task.gradingContext}</p>
            {skill === 'speaking' ? (
              <>
                <button type="button" className="link-btn" onClick={() => speak(task.gradingContext, { rate: slow ? 0.8 : 0.95 })}><Icon name="speaker" /> {t('official.listenTask')}</button>
                <Recorder storageKey={`official:${valid.id}:${i}`} hasClip={valid.recorded[i]} onSaved={() => update((a) => (a.recorded[i] = true))} />
              </>
            ) : null}
            <label className={`field${missing === i ? ' has-error' : ''}`}>
              <span className="field-label">{skill === 'speaking' ? t('official.speakingText') : t('bank.writingAnswer')}</span>
              <textarea lang="en" rows={skill === 'speaking' ? 3 : 8} maxLength={14000} value={answers[i]} onChange={(e) => update((a) => (a.answers[skill][i] = e.target.value))} />
            </label>
            {skill === 'writing' ? <p className="word-count">{t('common.words', { count: wordCount(answers[i]) })}{task.minWords ? <span className="muted"> · {t('bank.minWords', { n: task.minWords })}</span> : null}</p> : null}
          </Card>
        ))
      )}
      {skill === 'speaking' ? (
        <label className="check-row">
          <input type="checkbox" checked={valid.consent} onChange={(e) => update((a) => (a.consent = e.target.checked))} />
          {t('official.consent')}
        </label>
      ) : null}
      {missing != null ? <Banner tone="warning">{t('official.missing', { n: missing + 1 })}</Banner> : null}
      <div className="actions sticky-actions">
        {valid.step ? <Button variant="ghost" icon="back" onClick={() => update((a) => (a.step -= 1))}>{t('exams.prev')}</Button> : null}
        <Button onClick={next}>{skill === 'speaking' ? t('official.finish') : t('exams.nextSection')}</Button>
      </div>
    </div>
  )
}
