import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/api'
import type { Entitlements, Lang, TutorTurn } from '@/api/types'
import { AiBadge, Badge, Banner, Button, ButtonLink, Card, Icon, Stat } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { SCENARIOS } from '@/data/practice'
import { formatClock, now, uid } from '@/lib/core'
import { canRecognise, canRecord, speak, stopSpeaking } from '@/lib/media'
import { captureVoice, recognise, type VoiceCapture } from '@/lib/voice'
import { useServerConfig } from '@/store/config'
import { wordCount } from '@/lib/text'
import { addVocab, logActivity } from '@/store/progress'
import { usePrefs } from '@/store/prefs'
import { useRequiredUser } from '@/store/session'
import { reportAiError } from '@/lib/aiReport'

export default function TutorSession() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const navigate = useNavigate()
  const { scenario: scenarioId } = useParams()
  const scenario = SCENARIOS.find((s) => s.id === scenarioId)
  const user = useRequiredUser()
  const slow = usePrefs((s) => s.slowSpeech)
  const [aiSource, setAiSource] = useState<'model' | 'demo' | undefined>()
  const [turns, setTurns] = useState<TutorTurn[]>([])
  const [text, setText] = useState('')
  const [interim, setInterim] = useState('')
  const [thinking, setThinking] = useState(false)
  const [listening, setListening] = useState(false)
  const [voice, setVoice] = useState(true)
  const [feedbackOn, setFeedbackOn] = useState(true)
  const [ent, setEnt] = useState<Entitlements | null>(null)
  const [ended, setEnded] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [helper, setHelper] = useState(false)
  const started = useRef(Date.now())
  const capture = useRef<VoiceCapture | null>(null)
  const [transcribing, setTranscribing] = useState(false)
  const [level, setLevel] = useState(0)
  const config = useServerConfig((st) => st.config)
  const canSpeak = canRecord() && (canRecognise() || !!config?.stt)
  const bottom = useRef<HTMLDivElement>(null)
  const idle = useRef<number>(0)

  useEffect(() => {
    if (!scenario) return
    setTurns([{ id: uid(), role: 'ai', text: scenario.opener, at: now() }])
    api.billing.entitlements().then(setEnt).catch(() => {})
    api.consents.list().then((c) => setFeedbackOn(c.find((x) => x.type === 'ai_feedback')?.granted ?? true)).catch(() => {})
    if (voice) speak(scenario.opener, { rate: slow ? 0.8 : 1 })
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - started.current) / 1000)), 1000)
    return () => {
      clearInterval(timer)
      stopSpeaking()
      capture.current?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId])

  useEffect(() => {
    // Scroll only the conversation, never the whole page (keeps the composer in view when zoomed).
    const log = bottom.current?.parentElement
    if (log) log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' })
    // AI-10: after 8 seconds of silence a helper phrase appears.
    setHelper(false)
    window.clearTimeout(idle.current)
    idle.current = window.setTimeout(() => setHelper(true), 8000)
    return () => window.clearTimeout(idle.current)
  }, [turns])

  if (!scenario) return <Banner tone="warning" action={<ButtonLink to="/tutor" size="sm">{t('tutor.title')}</ButtonLink>}>{t('tutor.notFound')}</Banner>

  const limit = ent?.limits.aiMinutesPerDay ?? null
  const usedMinutes = (ent?.usage.aiMinutesToday ?? 0) + elapsed / 60
  const overLimit = limit != null && usedMinutes >= limit
  const userTurns = turns.filter((x) => x.role === 'user')
  const words = userTurns.reduce((s, x) => s + wordCount(x.text), 0)
  const corrections = userTurns.flatMap((x) => x.corrections ?? [])

  async function send(raw: string) {
    const value = raw.trim()
    if (!value || thinking || !scenario) return
    if (overLimit) return
    stopSpeaking()
    const mine: TutorTurn = { id: uid(), role: 'user', text: value, at: now() }
    const history = [...turns, mine]
    setTurns(history)
    setText('')
    setInterim('')
    setThinking(true)
    try {
      const reply = await api.tutor.reply({ scenarioId: scenario.id, history, text: value, lang, teen: user.ageBand === 'teen' })
      if (reply.source) setAiSource(reply.source)
      setTurns((list) => list.map((x) => (x.id === mine.id ? { ...x, corrections: reply.corrections } : x)).concat({ ...reply, corrections: undefined }))
      if (voice) speak(reply.text, { rate: slow ? 0.8 : 1 })
    } catch (e) {
      toast(e instanceof ApiError ? t(`errors.${e.code}` as never, { defaultValue: t('common.error') }) : t('common.error'), 'danger')
    } finally {
      setThinking(false)
    }
  }

  async function toggleMic() {
    if (listening) {
      void capture.current?.stop()
      return
    }
    if (transcribing) return
    stopSpeaking()
    let cap: VoiceCapture
    try {
      cap = await captureVoice({ maxSec: 90, silenceSec: 2.5, onLevel: setLevel, onInterim: setInterim })
    } catch {
      toast(t('common.micDenied'), 'warning')
      return
    }
    capture.current = cap
    setListening(true)
    const result = await cap.done
    capture.current = null
    setListening(false)
    setLevel(0)
    setTranscribing(true)
    const spoken = await recognise(result, !!config?.stt, (wav) => api.speech.transcribe(wav))
    setTranscribing(false)
    setInterim('')
    if (!spoken) {
      toast(t('tutor.notHeard'), 'warning')
      return
    }
    void send(spoken)
  }

  async function finish() {
    capture.current?.cancel()
    stopSpeaking()
    const minutes = elapsed / 60
    const speakingSec = Math.round(words / 2.2)
    await api.billing.useAiMinutes(minutes).catch(() => null)
    logActivity('tutor', { speakingSec, meta: scenario!.id })
    scenario!.phrases.forEach((p) => addVocab(p, '', 'ai'))
    setEnded(true)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void send(text)
  }

  if (ended) {
    return (
      <div className="narrow">
        <Card>
          <div className="row-between"><h1>{t('tutor.summaryTitle')}</h1><AiBadge demo={api.mode === 'mock' || aiSource === 'demo'} /></div>
          <p className="lead">{t('tutor.summaryLead')}</p>
          <div className="grid-3">
            <Stat icon="clock" label={t('tutor.duration')} value={formatClock(elapsed)} />
            <Stat icon="chat" label={t('tutor.yourTurns')} value={userTurns.length} />
            <Stat icon="mic" label={t('tutor.wordsSpoken')} value={words} />
          </div>
          {feedbackOn ? (
            <>
              <h3>{t('tutor.corrections')}</h3>
              {corrections.length ? (
                <ul className="corrections">
                  {corrections.map((c, i) => (
                    <li key={i}><s lang="en">{c.original}</s> <Icon name="next" /> <b lang="en">{c.corrected}</b></li>
                  ))}
                </ul>
              ) : (
                <p className="muted">{t('tutor.noCorrections')}</p>
              )}
              <h3>{t('tutor.phrasesAdded')}</h3>
              <div className="chips">{scenario.phrases.map((p) => <Badge key={p} tone="brand">{p}</Badge>)}</div>
            </>
          ) : (
            <Banner tone="info">{t('tutor.feedbackOff')}</Banner>
          )}
          <p className="muted small">{t('tutor.privacy')}</p>
          <div className="actions">
            <Button icon="refresh" onClick={() => navigate(0)}>{t('tutor.again')}</Button>
            <ButtonLink to="/tutor" variant="secondary">{t('tutor.otherScenario')}</ButtonLink>
            <ButtonLink to="/vocabulary" variant="ghost">{t('nav.items.vocabulary')}</ButtonLink>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="chat-page">
      <div className="chat-head">
        <Link to="/tutor" className="icon-btn" aria-label={t('common.back')}><Icon name="back" /></Link>
        <div>
          <h1>{scenario.title[lang]}</h1>
          <p className="muted small">{scenario.role[lang]}</p>
        </div>
        <div className="chat-meta">
          <AiBadge demo={api.mode === 'mock' || aiSource === 'demo'} />
          <span className="chip"><Icon name="clock" /> {formatClock(elapsed)}</span>
          <button type="button" className="chip" aria-pressed={voice} onClick={() => { setVoice(!voice); stopSpeaking() }}>
            <Icon name={voice ? 'speaker' : 'x'} /> {voice ? t('tutor.voiceOn') : t('tutor.voiceOff')}
          </button>
          <Button size="sm" variant="secondary" onClick={finish}>{t('tutor.end')}</Button>
        </div>
      </div>

      <div className="chat-log" aria-live="polite">
        <p className="chat-disclaimer"><Icon name="info" /> {t('tutor.disclaimer')}</p>
        {turns.map((turn) => (
          <div key={turn.id} className={`bubble-row ${turn.role}`}>
            <div className={`bubble ${turn.role}${turn.refusal ? ' refusal' : ''}`}>
              {turn.role === 'ai' ? <AiBadge /> : null}
              <p lang={turn.refusal ? undefined : 'en'}>{turn.text}</p>
              {turn.role === 'ai' ? (
                <div className="bubble-tools">
                  <button type="button" className="link-btn small" onClick={() => speak(turn.text, { rate: slow ? 0.8 : 1 })}><Icon name="speaker" /> {t('common.listen')}</button>
                  <button type="button" className="link-btn small" onClick={() => reportAiError({ kind: 'tutor', source: aiSource, content: turn.text }, t('ai.reportThanks'))}><Icon name="flag" /> {t('ai.reportError')}</button>
                  {turn.latencyMs ? <span className="muted tiny">{(turn.latencyMs / 1000).toFixed(1)} {t('common.sec')}</span> : null}
                </div>
              ) : null}
              {feedbackOn && turn.corrections?.length ? (
                <div className="bubble-fix">
                  {turn.corrections.map((c, i) => (
                    <span key={i}><s lang="en">{c.original}</s> → <b lang="en">{c.corrected}</b></span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ))}
        {thinking ? <div className="bubble-row ai"><div className="bubble ai typing"><span /><span /><span /></div></div> : null}
        {interim ? <div className="bubble-row user"><div className="bubble user interim"><p lang="en">{interim}</p></div></div> : null}
        <div ref={bottom} />
      </div>

      {overLimit ? (
        <Card className="limit-card">
          <h3>{t('tutor.limitTitle')}</h3>
          <p>{t('tutor.limitText', { limit: limit ?? 0 })}</p>
          <div className="actions">
            <ButtonLink to="/premium" icon="crown">{t('tutor.limitPremium')}</ButtonLink>
            <Button variant="secondary" onClick={finish}>{t('tutor.end')}</Button>
          </div>
        </Card>
      ) : (
        <form className="composer" onSubmit={submit}>
          {helper && !thinking ? (
            <div className="helpers" aria-label={t('tutor.helpers')}>
              <span className="muted small">{t('tutor.helpers')}:</span>
              {scenario.phrases.map((p) => (
                <button key={p} type="button" className="chip-toggle" lang="en" onClick={() => setText((v) => (v ? v + ' ' : '') + p)}>{p}</button>
              ))}
            </div>
          ) : null}
          {listening ? <p className="muted small composer-hint">{t('tutor.listeningHint')}</p> : transcribing ? <p className="muted small composer-hint">{t('tutor.transcribing')}</p> : null}
          <div className="composer-row">
            <button type="button" className={`mic-btn${listening ? ' is-live' : ''}`} style={listening ? { boxShadow: `0 0 0 ${4 + Math.round(level * 14)}px rgba(118, 32, 59, .18)` } : undefined} onClick={() => void toggleMic()} aria-pressed={listening} aria-label={listening ? t('common.stopRecording') : t('tutor.speak')} disabled={!canSpeak || transcribing || thinking} title={canSpeak ? '' : t('common.notSupported')}>
              <Icon name={listening ? 'stop' : 'mic'} />
            </button>
            <input lang="en" value={text} onChange={(e) => setText(e.target.value)} placeholder={transcribing ? t('tutor.transcribing') : listening ? t('tutor.listening') : t('tutor.placeholder')} aria-label={t('tutor.placeholder')} maxLength={600} />
            <Button type="submit" icon="next" disabled={!text.trim() || thinking} aria-label={t('tutor.send')}><span className="btn-label">{t('tutor.send')}</span></Button>
          </div>
        </form>
      )}
    </div>
  )
}
