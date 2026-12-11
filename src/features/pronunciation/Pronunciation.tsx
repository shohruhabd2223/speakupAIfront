import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Lang, PronunciationScore } from '@/api/types'
import { AiBadge, Banner, Button, Card, Icon, PageHeader, Ring } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { PRONUNCIATION } from '@/data/practice'
import { cx } from '@/lib/core'
import { canRecognise, canRecord, speak } from '@/lib/media'
import { captureVoice, type VoiceCapture } from '@/lib/voice'
import { errorMessage } from '@/lib/errors'
import { useServerConfig } from '@/store/config'
import { logActivity, progress, useProgress } from '@/store/progress'
import { usePrefs } from '@/store/prefs'

export default function Pronunciation() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const slow = usePrefs((s) => s.slowSpeech)
  const stats = useProgress((d) => d.pronunciation)
  const [setIndex, setSetIndex] = useState(0)
  const [word, setWord] = useState(PRONUNCIATION[0].words[0])
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState(false)
  const [result, setResult] = useState<PronunciationScore | null>(null)
  const [clipUrl, setClipUrl] = useState<string | null>(null)
  const capture = useRef<VoiceCapture | null>(null)
  const [level, setLevel] = useState(0)
  const config = useServerConfig((st) => st.config)
  const set = PRONUNCIATION[setIndex]
  const recognition = canRecord() && (canRecognise() || !!config?.stt)

  useEffect(() => () => capture.current?.cancel(), [])
  useEffect(() => () => { if (clipUrl) URL.revokeObjectURL(clipUrl) }, [clipUrl])

  function pick(i: number) {
    setSetIndex(i)
    setWord(PRONUNCIATION[i].words[0])
    setResult(null)
    setClipUrl(null)
  }

  async function score(heard: string, audio: Blob | null) {
    setBusy(true)
    try {
      const res = await api.pronunciation.score({ target: word, heard, audio: audio ?? undefined })
      setResult(res)
      progress.update((d) => {
        const s = (d.pronunciation[set.phoneme] ??= { best: 0, attempts: 0 })
        s.attempts++
        s.best = Math.max(s.best, res.overall)
      })
      logActivity('pronunciation', { speakingSec: 3, meta: word })
    } catch (e) {
      toast(errorMessage(t, e), 'danger')
    } finally {
      setBusy(false)
    }
  }

  async function record() {
    if (live) {
      void capture.current?.stop()
      return
    }
    setResult(null)
    setClipUrl(null)
    let cap: VoiceCapture
    try {
      // A short word: stop 1.2 s after the learner goes quiet, at most 6 s.
      cap = await captureVoice({ maxSec: 6, silenceSec: 1.2, onLevel: setLevel })
    } catch {
      toast(t('common.micDenied'), 'warning')
      return
    }
    capture.current = cap
    setLive(true)
    const result = await cap.done
    capture.current = null
    setLive(false)
    setLevel(0)
    setClipUrl(URL.createObjectURL(result.blob))
    void score(result.browserText, config?.stt ? result.wav : null)
  }

  const pairs = Object.entries(set.confusions).flatMap(([w, list]) => list.slice(0, 1).map((c) => [w, c] as const))

  return (
    <div>
      <PageHeader eyebrow={<><AiBadge /> {t('pron.eyebrow')}</>} title={t('pron.title')} lead={t('pron.lead')} />
      {!recognition ? <Banner tone="warning">{t('pron.noRecognition')}</Banner> : null}
      <div className="phoneme-tabs" role="tablist" aria-label={t('pron.sounds')}>
        {PRONUNCIATION.map((p, i) => (
          <button key={p.phoneme} type="button" role="tab" aria-selected={i === setIndex} className={cx('phoneme-tab', i === setIndex && 'is-active')} onClick={() => pick(i)}>
            <b>/{p.phoneme}/</b>
            <small>{stats[p.phoneme] ? t('pron.best', { score: stats[p.phoneme].best }) : t('pron.notTried')}</small>
          </button>
        ))}
      </div>
      <div className="pron-grid">
        <Card>
          <h2>/{set.phoneme}/</h2>
          <p>{set.tip[lang]}</p>
          <h3>{t('pron.words')}</h3>
          <div className="chips">
            {set.words.map((w) => (
              <button key={w} type="button" className={cx('chip-toggle', w === word && 'is-active')} lang="en" onClick={() => { setWord(w); setResult(null); setClipUrl(null) }}>{w}</button>
            ))}
          </div>
          <h3>{t('pron.pairs')}</h3>
          <ul className="pairs">
            {pairs.map(([a, b]) => (
              <li key={a + b}>
                <button type="button" className="link-btn" lang="en" onClick={() => speak(a, { rate: slow ? 0.6 : 0.85 })}><Icon name="speaker" /> {a}</button>
                <span className="muted">vs</span>
                <button type="button" className="link-btn" lang="en" onClick={() => speak(b, { rate: slow ? 0.6 : 0.85 })}><Icon name="speaker" /> {b}</button>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="pron-practice">
          <p className="eyebrow">{t('pron.sayWord')}</p>
          <p className="pron-word" lang="en">{word}</p>
          <div className="actions center">
            <Button variant="secondary" icon="speaker" onClick={() => speak(word, { rate: slow ? 0.6 : 0.85 })}>{t('pron.model')}</Button>
            <Button icon={live ? 'stop' : 'mic'} onClick={record} loading={busy} className={live ? 'is-live' : undefined}>{live ? t('common.stopRecording') : t('pron.record')}</Button>
          </div>
          {live ? (
            <>
              <p className="recording-dot">{t('common.recording')}</p>
              <span className="level-bar" aria-hidden="true"><span style={{ width: `${Math.round(level * 100)}%` }} /></span>
            </>
          ) : null}
          {clipUrl ? <audio controls src={clipUrl} className="audio" aria-label={t('common.playRecording')} /> : null}
          {result ? (
            <div className="pron-result">
              <Ring value={result.overall} max={100} size={104} label={t('pron.score')}>
                <b>{result.overall}</b>
                <small>/100</small>
              </Ring>
              <div>
                <p><b>{t(`pron.intelligibility.${result.intelligibility}`)}</b></p>
                {result.heard ? <p className="muted">{t('pron.heard')}: <span lang="en">“{result.heard}”</span></p> : <p className="muted">{t('pron.nothingHeard')}</p>}
                {result.phonemes.map((p) => (
                  <p key={p.symbol}>/{p.symbol}/ — {p.score}/100</p>
                ))}
                {result.phonemes[0]?.tip ? <Banner tone="info" title={t('pron.drill')}>{result.phonemes[0].tip}</Banner> : null}
                <p className="muted small">{t('pron.accentNote')}</p>
              </div>
            </div>
          ) : !recognition && clipUrl ? (
            <p className="muted">{t('pron.selfCompare')}</p>
          ) : null}
        </Card>
      </div>
    </div>
  )
}
