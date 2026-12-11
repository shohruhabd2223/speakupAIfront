import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Icon } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { formatClock } from '@/lib/core'
import { canRecord, clip, levelMeter, startRecording, type Recording } from '@/lib/media'

/**
 * Records an answer, keeps it on this device (IndexedDB) under `storageKey`
 * and lets the learner play it back.
 */
export function Recorder({ storageKey, hasClip, onSaved, maxSec = 360, disabled }: { storageKey: string; hasClip?: boolean; onSaved(blob: Blob, seconds: number): void; maxSec?: number; disabled?: boolean }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'recording' | 'saving'>('idle')
  const [seconds, setSeconds] = useState(0)
  const [level, setLevel] = useState(0)
  const [url, setUrl] = useState<string | null>(null)
  const rec = useRef<Recording | null>(null)
  const stopMeter = useRef<() => void>(() => {})
  const timer = useRef<number>(0)
  const began = useRef(0)

  useEffect(() => () => {
    rec.current?.cancel()
    stopMeter.current()
    window.clearInterval(timer.current)
  }, [])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  async function start() {
    if (!canRecord()) {
      toast(t('common.notSupported'), 'warning')
      return
    }
    try {
      rec.current = await startRecording()
    } catch {
      toast(t('common.micDenied'), 'warning')
      return
    }
    setSeconds(0)
    setState('recording')
    stopMeter.current = levelMeter(rec.current.stream, setLevel)
    began.current = Date.now()
    timer.current = window.setInterval(() => {
      const s = Math.round((Date.now() - began.current) / 1000)
      setSeconds(s)
      if (s >= maxSec) void stop()
    }, 250)
  }

  async function stop() {
    window.clearInterval(timer.current)
    stopMeter.current()
    const r = rec.current
    rec.current = null
    if (!r) return
    setState('saving')
    const blob = await r.stop()
    try {
      await clip(storageKey, blob)
      setUrl(URL.createObjectURL(blob))
      onSaved(blob, Math.round((Date.now() - began.current) / 1000))
    } catch {
      toast(t('recorder.saveError'), 'danger')
    } finally {
      setState('idle')
      setLevel(0)
    }
  }

  async function play() {
    if (url) return
    const blob = await clip(storageKey).catch(() => undefined)
    if (blob) setUrl(URL.createObjectURL(blob))
    else toast(t('recorder.notFound'), 'warning')
  }

  return (
    <div className="recorder">
      {state === 'recording' ? (
        <Button variant="danger" icon="stop" onClick={stop}>{t('common.stopRecording')}</Button>
      ) : (
        <Button variant="secondary" icon="mic" onClick={start} loading={state === 'saving'} disabled={disabled}>
          {hasClip ? t('recorder.again') : t('common.record')}
        </Button>
      )}
      {state === 'recording' ? (
        <span className="rec-live">
          <span className="rec-meter" aria-hidden="true"><i style={{ transform: `scaleY(${0.2 + level})` }} /><i style={{ transform: `scaleY(${0.2 + level * 0.7})` }} /><i style={{ transform: `scaleY(${0.2 + level * 0.9})` }} /></span>
          {formatClock(seconds)}
        </span>
      ) : null}
      {hasClip && !url && state === 'idle' ? (
        <button type="button" className="link-btn" onClick={play}><Icon name="play" /> {t('common.playRecording')}</button>
      ) : null}
      {url ? <audio controls src={url} className="audio" aria-label={t('common.playRecording')} /> : null}
      <p className="muted tiny">{t('recorder.local')}</p>
    </div>
  )
}
