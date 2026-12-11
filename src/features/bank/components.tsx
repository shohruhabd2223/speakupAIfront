import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Lang } from '@/api/types'
import { AiReviewView, Badge, Button, Card, Icon } from '@/components/ui'
import { Recorder } from '@/components/media/Recorder'
import { asList, isAnswered, isCorrect, isObjective, openNote, playLimit, type BankGroup, type BankItem, type Reply } from '@/lib/bank'
import { cx, pad } from '@/lib/core'
import { wordCount } from '@/lib/text'
import { toast } from '@/components/ui/toast'
import { errorMessage } from '@/lib/errors'
import { clip, toWav } from '@/lib/media'
import { asset } from '@/lib/asset'

const paragraphs = (text?: string) =>
  String(text ?? '')
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)

function Diagram({ g }: { g: BankGroup }) {
  const { t } = useTranslation()
  const d = g.diagram
  if (!d?.rows) return null
  const table = (
    <div className="table-wrap" tabIndex={0}>
      <table lang="en">
        <caption>{d.caption}</caption>
        <tbody>
          {d.rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (g.skill !== 'listening' && (i === 0 || j === 0) ? <th key={j} scope={i === 0 ? 'col' : 'row'}>{v}</th> : <td key={j}>{v}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  if (!d.kind || d.kind === 'table') return table
  return (
    <figure className="chart">
      <figcaption lang="en">{d.caption}</figcaption>
      <img src={asset(`media/bank/charts/${g.id}.png`)} alt={d.caption} loading="lazy" />
      <details>
        <summary>{t('bank.tableDetails')}</summary>
        {table}
      </details>
    </figure>
  )
}

export function Stimulus({ g, mode, plays = 0, onPlay }: { g: BankGroup; mode: 'practice' | 'mock' | 'review'; plays?: number; onPlay?: () => void }) {
  const { t } = useTranslation()
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const limit = playLimit(g.track)
  const src = asset(`media/bank/audio/${g.id}.opus`)

  function playLimited() {
    const a = audio.current
    if (!a || playing || plays >= limit) return
    a.currentTime = 0
    a.onplaying = () => {
      if (!playing) {
        setPlaying(true)
        onPlay?.()
      }
    }
    a.onended = () => setPlaying(false)
    a.onerror = () => setPlaying(false)
    void a.play().catch(() => setPlaying(false))
  }

  return (
    <Card className="stimulus">
      <p className="eyebrow">{t(`skills.${g.skill}`)} · {t('bank.part', { part: g.part })}</p>
      <h2 lang="en">{g.title}</h2>
      {g.instruction ? <p className="instruction" lang="en">{g.instruction}</p> : null}
      {g.skill === 'listening' ? (
        mode === 'mock' ? (
          <div className="listen-box">
            <Button icon={playing ? 'pause' : 'headphones'} onClick={playLimited} disabled={playing || plays >= limit}>
              {playing ? t('bank.playing') : t('bank.playAudio')}
            </Button>
            <span className="muted">{t('bank.playsLeft', { count: Math.max(0, limit - plays) })}</span>
            <audio ref={audio} src={src} preload="none" />
          </div>
        ) : (
          <>
            <audio controls src={src} preload="metadata" className="audio" aria-label={g.title} />
            {g.transcript ? (
              <details className="transcript">
                <summary>{t('bank.transcript')}</summary>
                <div lang="en">{paragraphs(g.transcript).map((p, i) => <p key={i}>{p}</p>)}</div>
              </details>
            ) : null}
          </>
        )
      ) : null}
      {g.scene?.left ? (
        <div className="photos">
          {[g.scene.left, g.scene.right].filter(Boolean).map((alt, i) => {
            const tag = g.scene?.right ? (i ? 'b' : 'a') : 'cue'
            return (
              <figure key={tag}>
                <img width={510} height={340} loading="lazy" src={asset(`media/bank/scenes/${pad(g.set)}-${tag}.webp`)} alt={alt} />
                <figcaption>{g.scene?.right ? t('bank.picture', { n: i ? 'B' : 'A' }) : t('bank.cue')}</figcaption>
              </figure>
            )
          })}
        </div>
      ) : null}
      {g.stimulus ? <div className="reading-text" lang="en">{paragraphs(g.stimulus).map((p, i) => <p key={i}>{p}</p>)}</div> : null}
      <Diagram g={g} />
    </Card>
  )
}

interface QuestionProps {
  q: BankItem
  g: BankGroup
  reply: Reply
  index: number
  mode: 'practice' | 'mock' | 'review'
  clipKey: string
  onChange(patch: Partial<Reply>): void
  onCheck?(): void
  onRedo?(): void
}

export function QuestionCard({ q, g, reply, index, mode, clipKey, onChange, onCheck, onRedo }: QuestionProps) {
  const { t, i18n } = useTranslation()
  const locked = mode === 'review' || !!reply.checked
  const objective = isObjective(q)
  const answered = isAnswered(q, reply)
  const right = objective && isCorrect(q, reply.value)
  const [aiBusy, setAiBusy] = useState(false)
  const note = openNote(q, reply)

  async function askAi() {
    setAiBusy(true)
    try {
      // Speaking: the saved recording goes to the server recogniser too (as 16 kHz WAV).
      const recorded = q.type === 'speaking' && reply.recorded ? await clip(clipKey).catch(() => undefined) : undefined
      const audio = recorded ? await toWav(recorded).catch(() => null) : null
      const review = await api.review.evaluate({
        skill: q.type === 'speaking' ? 'speaking' : 'writing',
        scale: g.track === 'CEFR' ? 'cefr' : 'ielts',
        lang: i18n.language as Lang,
        tasks: [{ part: g.part, prompt: q.prompt, text: String(reply.value ?? ''), minWords: q.minWords, maxWords: q.maxWords, audio }],
      })
      onChange({ aiReview: review })
    } catch (e) {
      toast(errorMessage(t, e), 'danger')
    } finally {
      setAiBusy(false)
    }
  }

  let control
  if (q.type === 'choice' || q.type === 'multi') {
    const selected = asList(reply.value)
    control = (
      <div className="options compact">
        {q.options?.map((o) => {
          const checked = selected.includes(o)
          const state = locked ? (asList(q.answer).includes(o) ? 'is-answer' : checked ? 'is-wrong' : '') : ''
          return (
            <label key={o} className={cx('option', checked && 'is-selected', state)}>
              <input
                type={q.type === 'multi' ? 'checkbox' : 'radio'}
                name={q.id}
                checked={checked}
                disabled={locked}
                onChange={(e) => {
                  if (q.type === 'multi') onChange({ value: e.target.checked ? [...selected, o] : selected.filter((x) => x !== o) })
                  else onChange({ value: o })
                }}
              />
              <span lang="en">{o}</span>
            </label>
          )
        })}
      </div>
    )
  } else if (q.type === 'text') {
    control = (
      <label className="field">
        <span className="field-label">{t('bank.yourAnswer')}</span>
        <input type="text" lang="en" autoComplete="off" disabled={locked} value={String(reply.value ?? '')} onChange={(e) => onChange({ value: e.target.value })} />
      </label>
    )
  } else {
    const speech = q.type === 'speaking'
    control = (
      <>
        {q.target ? <p className="target"><Icon name="target" /> <span lang="en">{q.target}</span></p> : null}
        {speech ? (
          <>
            {!locked ? <Recorder storageKey={clipKey} hasClip={reply.recorded} onSaved={() => onChange({ recorded: true, aloud: true })} /> : reply.recorded ? <Recorder storageKey={clipKey} hasClip disabled onSaved={() => {}} /> : null}
            <label className="check-row">
              <input type="checkbox" checked={!!reply.aloud} disabled={locked} onChange={(e) => onChange({ aloud: e.target.checked })} />
              {t('bank.answeredAloud')}
            </label>
          </>
        ) : null}
        <label className="field">
          <span className="field-label">{speech ? t('bank.speakingNotes') : t('bank.writingAnswer')}</span>
          <textarea lang="en" rows={speech ? 3 : 8} readOnly={locked} value={String(reply.value ?? '')} onChange={(e) => onChange({ value: e.target.value })} />
        </label>
        {!speech ? (
          <p className="word-count">
            {t('common.words', { count: wordCount(String(reply.value ?? '')) })}
            {q.minWords ? <span className="muted"> · {t('bank.minWords', { n: q.minWords })}</span> : null}
          </p>
        ) : null}
      </>
    )
  }

  return (
    <Card as="article" className="question">
      <h3 className="question-title">
        <span className="q-num">{index + 1}</span>
        <span lang="en">{q.prompt}</span>
      </h3>
      {control}
      {locked ? (
        <div className={cx('feedback', answered && objective && (right ? 'is-right' : 'is-wrong'))}>
          <b>{!answered ? t('bank.noAnswer') : objective ? (right ? t('bank.right') : t('bank.wrong')) : t('bank.review')}</b>
          {objective ? (
            <>
              <p>{t('bank.key')}: <strong lang="en">{asList(q.answer).join(q.type === 'multi' ? ' + ' : ' / ')}</strong></p>
              {q.explanation ? <p className="explanation" lang="en">{q.explanation}</p> : null}
            </>
          ) : (
            <>
              {note.kind === 'empty' ? <p>{t('bank.note.empty')}</p> : null}
              {note.kind === 'speaking' ? <p>{note.recorded ? t('bank.note.recorded') : note.aloud ? t('bank.note.aloud') : t('bank.note.typed')}</p> : null}
              {note.kind === 'writing' ? (
                <p>
                  {t('bank.note.words', { n: note.words })}
                  {note.missing ? ' ' + t('bank.note.missing', { n: note.missing }) : ''}
                  {note.over ? ' ' + t('bank.note.over', { n: note.over }) : ''}
                  {note.punctuation ? ' ' + t('bank.note.punctuation') : ''}
                </p>
              ) : null}
              {q.rubric?.length ? (
                <>
                  <h4>{t('bank.rubric')}</h4>
                  <ul lang="en">{q.rubric.map((r) => <li key={r}>{r}</li>)}</ul>
                </>
              ) : null}
              {q.model ? (
                <details>
                  <summary>{t('bank.model')}</summary>
                  <div className="reading-text" lang="en">{paragraphs(q.model).map((p, i) => <p key={i}>{p}</p>)}</div>
                </details>
              ) : null}
              {reply.aiReview ? <AiReviewView review={reply.aiReview} /> : (answered && q.type === 'writing') || (q.type === 'speaking' && reply.recorded) ? (
                <Button variant="soft" size="sm" icon="sparkle" loading={aiBusy} onClick={askAi}>{t('bank.askAi')}</Button>
              ) : null}
            </>
          )}
          {mode === 'practice' && onRedo ? <button type="button" className="link-btn" onClick={onRedo}><Icon name="refresh" /> {t('bank.redo')}</button> : null}
        </div>
      ) : mode === 'practice' && onCheck ? (
        <div className="actions">
          <Button variant="secondary" size="sm" onClick={onCheck} disabled={!answered}>{objective ? t('bank.check') : t('bank.checkRubric')}</Button>
        </div>
      ) : null}
    </Card>
  )
}

export function SkillBadge({ skill }: { skill: string }) {
  const { t } = useTranslation()
  return <Badge tone="neutral">{t(`skills.${skill}` as never)}</Badge>
}
