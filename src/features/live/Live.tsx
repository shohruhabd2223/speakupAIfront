import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { MatchConnection } from '@/api/contract'
import type { CallSession, Entitlements, ReportCategory } from '@/api/types'
import { AiBadge, Badge, Banner, Button, ButtonLink, Card, Field, Icon, Modal, PageHeader, Stat } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { SPEAKING_HOURS, TOPICS } from '@/data/practice'
import { cx, formatClock, now, uid } from '@/lib/core'
import { canRecognise, levelMeter, listen, speak, stopSpeaking, type Listener } from '@/lib/media'
import { CALL_AUDIO, CALL_VIDEO, VoiceLink, type VoiceState } from '@/lib/rtc'
import { recordSegments, transcribePiece } from '@/lib/voice'
import { useServerConfig } from '@/store/config'
import { ApiError } from '@/api'
import { containsContactInfo, skipCooldown } from '@/lib/safety'
import { findCorrections, words as splitWords } from '@/lib/text'
import { addVocab, logActivity, progress, useProgress } from '@/store/progress'
import { useRequiredUser, useSession } from '@/store/session'

// Windows has no flag emojis (it shows the two letters, e.g. "uz"), so flags are shown elsewhere only.
const FLAGS = typeof navigator === 'undefined' || !/Windows/i.test(navigator.userAgent)
const flagOf = (f: string) => (FLAGS && f ? `${f} ` : '')

type Phase = 'lobby' | 'queue' | 'matched' | 'active' | 'reported' | 'feedback'
const ROUND = 10 * 60
const EXTEND = 5 * 60
const CATEGORIES: ReportCategory[] = ['nudity', 'minor', 'threat', 'self_harm', 'harassment', 'hate', 'contact', 'scam', 'spam', 'other']

interface ChatLine { id: string; from: 'me' | 'partner' | 'system'; text: string }

export default function Live() {
  const { t } = useTranslation()
  const user = useRequiredUser()
  const setUser = useSession((s) => s.setUser)
  const serverStt = useServerConfig((st) => !!st.config?.stt)
  // Sandbox only (ALLOW_ROLE_SWITCH): the trust level can be raised to T2 right from the call to test video.
  const devTrust = useServerConfig((st) => api.mode === 'mock' || !!st.config?.roleSwitch)
  const cooldownUntil = useProgress((d) => d.cooldownUntil)
  const [phase, setPhase] = useState<Phase>('lobby')
  const [ent, setEnt] = useState<Entitlements | null>(null)
  const [restricted, setRestricted] = useState(false)
  const [ack, setAck] = useState(false)
  const [goal, setGoal] = useState(user.goals[0] ?? 'conversation')
  const [session, setSession] = useState<CallSession | null>(null)
  const [wait, setWait] = useState(0)
  const [left, setLeft] = useState(ROUND)
  const [topic, setTopic] = useState(0)
  const [mic, setMic] = useState(false)
  const [level, setLevel] = useState(0)
  const [captions, setCaptions] = useState(false)
  const [chat, setChat] = useState<ChatLine[]>([])
  const [message, setMessage] = useState('')
  const [videoState, setVideoState] = useState<'off' | 'pending' | 'on' | 'declined'>('off')
  const [camera, setCamera] = useState(false)
  const [videoAsk, setVideoAsk] = useState<{ locked: boolean } | null>(null)
  const [needT2, setNeedT2] = useState(false)
  const [remoteVideo, setRemoteVideo] = useState<MediaStream | null>(null)
  const [partnerCamera, setPartnerCamera] = useState(false)
  const [partnerMic, setPartnerMic] = useState(true)
  const [remoteLevel, setRemoteLevel] = useState(0)
  const [voiceState, setVoiceState] = useState<VoiceState | null>(null)
  const [partnerVoice, setPartnerVoice] = useState(true)
  const [extendState, setExtendState] = useState<'none' | 'pending' | 'done'>('none')
  const [reportOpen, setReportOpen] = useState(false)
  const [category, setCategory] = useState<ReportCategory>('harassment')
  const [comment, setComment] = useState('')
  const [reportNumber, setReportNumber] = useState('')
  const [rating, setRating] = useState(0)
  const [mine, setMine] = useState<string[]>([])
  const [analysing, setAnalysing] = useState(false)

  const [feedbackOn, setFeedbackOn] = useState(true)
  const [duration, setDuration] = useState(0)
  const conn = useRef<MatchConnection | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const stopMeter = useRef<() => void>(() => {})
  const recog = useRef<Listener | null>(null)
  const stopSegments = useRef<() => Promise<void>>(() => Promise.resolve())
  const segmentsDone = useRef<Promise<void>>(Promise.resolve())
  const pieces = useRef<Blob[]>([])
  const spoke = useRef(false)
  // Each camera request gets a number; ending the call bumps it, so a camera that opens late is closed at once.
  const camGen = useRef(0)
  const startedAt = useRef(0)
  const sessionRef = useRef<CallSession | null>(null)
  const voice = useRef<VoiceLink | null>(null)
  const cameraTrack = useRef<MediaStreamTrack | null>(null)
  const localVideo = useRef<HTMLVideoElement>(null)
  const remoteVideoEl = useRef<HTMLVideoElement>(null)
  const partnerVoiceRef = useRef(true)
  const micRef = useRef(false)
  useEffect(() => {
    partnerVoiceRef.current = partnerVoice
  }, [partnerVoice])
  useEffect(() => {
    micRef.current = mic
  }, [mic])
  useEffect(() => {
    if (remoteVideoEl.current) remoteVideoEl.current.srcObject = remoteVideo
  }, [remoteVideo, partnerCamera])
  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = camera && cameraTrack.current ? new MediaStream([cameraTrack.current]) : null
  }, [camera])
  useEffect(() => {
    sessionRef.current = session
  }, [session])

  useEffect(() => {
    api.billing.entitlements().then(setEnt).catch(() => {})
    api.safety.restrictions().then((r) => setRestricted(r.some((x) => !x.expiresAt || new Date(x.expiresAt) > new Date()))).catch(() => {})
    api.consents.list().then((c) => setFeedbackOn(c.find((x) => x.type === 'ai_feedback')?.granted ?? true)).catch(() => {})
    return () => cleanup()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Waiting timer and call countdown.
  useEffect(() => {
    if (phase !== 'queue' && phase !== 'active') return
    const id = setInterval(() => {
      if (phase === 'queue') setWait((w) => w + 1)
      else setLeft((l) => Math.max(0, l - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase === 'active' && left === 0) void endCall('normal')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase])

  function closeVoice() {
    camGen.current++
    voice.current?.close()
    voice.current = null
    cameraTrack.current?.stop()
    cameraTrack.current = null
    setCamera(false)
    setRemoteVideo(null)
    setPartnerCamera(false)
    setPartnerMic(true)
    setRemoteLevel(0)
    setVoiceState(null)
    setVideoAsk(null)
    setNeedT2(false)
  }

  function sendMediaState(next: { mic?: boolean; camera?: boolean }) {
    conn.current?.send({ type: 'media_state', mic: next.mic ?? micRef.current, camera: next.camera ?? !!cameraTrack.current })
  }

  /** Switches our camera on or off in a video call (the video slot is already negotiated). */
  async function enableCamera(on: boolean) {
    if (!on) {
      camGen.current++
      await voice.current?.setCamera(null)
      cameraTrack.current?.stop()
      cameraTrack.current = null
      setCamera(false)
      sendMediaState({ camera: false })
      return
    }
    if (cameraTrack.current?.readyState === 'live') return // already on
    const gen = ++camGen.current
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: CALL_VIDEO })
      const track = cam.getVideoTracks()[0]
      if (gen !== camGen.current || !sessionRef.current) {
        // The call ended (or the camera was switched off) while the browser was opening it.
        cam.getTracks().forEach((tr) => tr.stop())
        return
      }
      cameraTrack.current = track
      await voice.current?.setCamera(track)
      setCamera(true)
      sendMediaState({ camera: true })
    } catch {
      if (gen === camGen.current) toast(t('live.cameraDenied'), 'warning')
    }
  }

  /** Level meter and (with the server recogniser) pieces of our own speech kept for the after-call feedback. */
  function startMicExtras(media: MediaStream) {
    stopMeter.current = levelMeter(media, (l) => {
      setLevel(l)
      if (l > 0.08) spoke.current = true
    })
    if (feedbackOn && serverStt) {
      // The pieces are only recognised after the call: recognising during the call would load the
      // computer running the server and make the call audio stutter.
      stopSegments.current = recordSegments(media, 30, (blob) => {
        if (!spoke.current) return
        spoke.current = false
        pieces.current.push(blob)
      })
    }
  }

  async function analysePieces() {
    const list = pieces.current.splice(0)
    if (!list.length) return
    setAnalysing(true)
    for (const blob of list) {
      const text = await transcribePiece(blob, (wav) => api.speech.transcribe(wav))
      if (text) setMine((m) => [...m, text])
    }
    setAnalysing(false)
  }

  function answerVideo(accepted: boolean) {
    setVideoAsk(null)
    conn.current?.send({ type: 'video_response', accepted })
  }

  /** Sandbox: raises our trust level to T2 so video can be tested. */
  async function becomeT2(): Promise<boolean> {
    try {
      setUser(await api.profile.setTrust('T2'))
      toast(t('settings.trustChanged', { level: 'T2' }), 'success')
      return true
    } catch {
      toast(t('common.error'), 'danger')
      return false
    }
  }

  function requestVideo() {
    if (!sessionRef.current?.demo && !['T2', 'T3'].includes(user.trustLevel)) {
      setNeedT2(true)
      return
    }
    setNeedT2(false)
    setVideoState('pending')
    conn.current?.send({ type: 'video_request' })
  }

  function cleanup() {
    stopSpeaking()
    segmentsDone.current = stopSegments.current()
    stopSegments.current = () => Promise.resolve()
    closeVoice()
    conn.current?.close()
    conn.current = null
    stopMeter.current()
    stream.current?.getTracks().forEach((tr) => tr.stop())
    stream.current = null
    recog.current?.stop()
    recog.current = null
    stopSpeaking()
    setMic(false)
  }

  // ---------- Gates (BR-01, BR-02, RM-1, AC-02, AC-03) ----------
  if (user.ageBand === 'teen') {
    return (
      <div className="narrow">
        <PageHeader eyebrow={t('live.eyebrow')} title={t('live.teenTitle')} lead={t('live.teenText')} />
        <ButtonLink to="/tutor" icon="sparkle">{t('nav.items.tutor')}</ButtonLink>
      </div>
    )
  }
  if (user.trustLevel === 'restricted' || restricted) {
    return (
      <div className="narrow">
        <PageHeader eyebrow={t('live.eyebrow')} title={t('live.restrictedTitle')} lead={t('live.restrictedText')} />
        <ButtonLink to="/safety" icon="shield">{t('nav.items.safety')}</ButtonLink>
      </div>
    )
  }
  if (!['T1', 'T2', 'T3'].includes(user.trustLevel)) {
    return (
      <div className="narrow">
        <PageHeader eyebrow={t('live.eyebrow')} title={t('live.verifyTitle')} lead={t('live.verifyText')} />
        <Card>
          <ul className="check-list">
            <li><Icon name="shield" /> {t('live.rule1')}</li>
            <li><Icon name="mic" /> {t('live.rule2')}</li>
            <li><Icon name="lock" /> {t('live.rule3')}</li>
          </ul>
          <ButtonLink to="/verify-age" size="lg" icon="shield">{t('live.verifyCta')}</ButtonLink>
        </Card>
      </div>
    )
  }

  const cooldown = cooldownUntil && cooldownUntil > Date.now() ? Math.ceil((cooldownUntil - Date.now()) / 1000) : 0
  const callLimit = ent?.limits.liveCallsPerDay ?? null
  const callsLeft = callLimit == null ? null : Math.max(0, callLimit - (ent?.usage.liveCallsToday ?? 0))
  const ownVideoOk = ['T2', 'T3'].includes(user.trustLevel)
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  const inHours = SPEAKING_HOURS.some((h) => {
    const [sh, sm] = h.start.split(':').map(Number)
    const [eh, em] = h.end.split(':').map(Number)
    return nowMin >= sh * 60 + sm && nowMin < eh * 60 + em
  })

  // Backend sends codes (country, language, goal, interests); the interface translates them.
  function reasonValue(key: string, value?: string) {
    if (!value) return ''
    if (key === 'goal') return t(`goals.${value as 'ielts'}`)
    if (key === 'l1') return t(`languages.${value as 'es'}`, { defaultValue: value })
    if (key === 'interests') return value.split(',').map((v) => t(`onboarding.interests.${v as 'travel'}`, { defaultValue: v })).join(', ')
    return value
  }
  const country = (code: string) => t(`countries.${code as 'AR'}`, { defaultValue: code })

  function onEvent(e: Parameters<Parameters<typeof api.match.connect>[1]>[0]) {
    if (e.type === 'matched') {
      closeVoice()
      setSession(e.session)
      setTopic(e.session.topic % TOPICS.length)
      setPhase('matched')
      if (e.session.demo) setChat([{ id: uid(), from: 'system', text: t('live.demoPartner') }])
      if (e.session.rtc && typeof RTCPeerConnection !== 'undefined') {
        voice.current = new VoiceLink({
          iceServers: e.session.rtc.iceServers,
          initiator: e.session.rtc.initiator,
          send: (data) => conn.current?.send({ type: 'signal', data }),
          onState: (state) => {
            setVoiceState(state)
            if (state === 'connected') setChat((c) => [...c, { id: uid(), from: 'system', text: t('live.voiceConnected') }])
            if (state === 'reconnecting') setChat((c) => [...c, { id: uid(), from: 'system', text: t('live.voiceReconnecting') }])
            if (state === 'failed') setChat((c) => [...c, { id: uid(), from: 'system', text: t('live.voiceFailed') }])
          },
          onRemoteVideo: setRemoteVideo,
          onRemoteLevel: setRemoteLevel,
        })
      }
    } else if (e.type === 'partner_ready') {
      voice.current?.partnerIsReady()
    } else if (e.type === 'signal') {
      void voice.current?.handle(e.data)
    } else if (e.type === 'partner_line') {
      setChat((c) => [...c, { id: uid(), from: 'partner', text: e.text }])
      // A demo partner has no microphone: its lines are read aloud so the call can be practised by ear.
      if (sessionRef.current?.demo && partnerVoiceRef.current) speak(e.text, { rate: 0.95 })
    } else if (e.type === 'video_request') {
      setVideoAsk({ locked: !!e.locked })
    } else if (e.type === 'media_state') {
      setPartnerMic(e.mic)
      setPartnerCamera(e.camera)
    } else if (e.type === 'video_answer') {
      if (e.accepted) {
        setVideoState('on')
        void enableCamera(true)
        toast(e.reason === 'demo' ? t('live.videoDemo') : t('live.videoAccepted'), 'success')
      } else if (e.reason === 'trust_me') {
        setVideoState('off')
        setNeedT2(true)
      } else if (e.reason === 'trust_partner') {
        setVideoState('off')
        toast(t('live.videoPartnerLocked'), 'info')
      } else {
        setVideoState('declined')
        toast(t('live.videoDeclined'), 'info')
      }
    } else if (e.type === 'extend_answer') {
      if (e.accepted) {
        setLeft((l) => l + EXTEND)
        setExtendState('done')
        toast(t('live.extended'), 'success')
      } else setExtendState('none')
    } else if (e.type === 'safety_stop') {
      cleanup()
      setPhase('reported')
    } else if (e.type === 'partner_left') {
      toast(t('live.partnerLeft'), 'info')
      void endCall('normal')
    } else if (e.type === 'error') {
      if (e.code === 'contact_blocked') {
        setChat((c) => [...c, { id: uid(), from: 'system', text: t('live.contactBlocked') }])
        return
      }
      toast(t(`live.matchErrors.${e.code as 'socket'}`, { defaultValue: t('live.noPartners') }), 'warning')
      cleanup()
      setPhase('lobby')
    }
  }

  function find() {
    setWait(0)
    setPhase('queue')
    setChat([])
    setMine([])
    pieces.current = []
    setVideoState('off')
    setExtendState('none')
    setLeft(ROUND)
    stopSpeaking()
    startedAt.current = 0
    conn.current = api.match.connect({ goal, levelRange: 1, mode: 'voice' }, onEvent)
  }

  async function startCall() {
    setPhase('active')
    window.scrollTo({ top: 0, behavior: 'smooth' }) // the call stage and controls first, also when zoomed in
    startedAt.current = Date.now()
    setChat((c) => [...c, { id: uid(), from: 'system', text: t('live.bufferNotice') }])
    try {
      setEnt(await api.billing.useLiveCall())
    } catch (e) {
      if (e instanceof ApiError && e.code === 'live_limit_reached') {
        toast(t('live.matchErrors.live_limit_reached'), 'warning')
        conn.current?.send({ type: 'leave' })
        cleanup()
        setSession(null)
        setPhase('lobby')
        return
      }
    }
    await toggleMic(true)
    if (voice.current && stream.current) {
      voice.current.attach(stream.current)
      conn.current?.send({ type: 'rtc_ready' })
      sendMediaState({ mic: true, camera: false })
    }
  }

  async function toggleMic(force?: boolean) {
    if (voice.current && stream.current) {
      // In a voice call the microphone track stays connected; it is only muted.
      const muted = mic && !force
      voice.current.setMuted(muted)
      stream.current.getAudioTracks().forEach((tr) => (tr.enabled = !muted))
      setMic(!muted)
      sendMediaState({ mic: !muted })
      if (muted) setLevel(0)
      return
    }
    if (mic && !force) {
      stopMeter.current()
      void stopSegments.current()
      stopSegments.current = () => Promise.resolve()
      stream.current?.getTracks().forEach((tr) => tr.stop())
      stream.current = null
      recog.current?.stop()
      recog.current = null
      setMic(false)
      setLevel(0)
      return
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: CALL_AUDIO })
      setMic(true)
      startMicExtras(stream.current)
      if (feedbackOn && serverStt) {
        /* pieces are recognised after the call (startMicExtras) */
      } else if (feedbackOn && canRecognise() && sessionRef.current?.demo) {
        // No server recogniser: the browser one is used only with a demo partner (no call audio to disturb).
        const start = () => {
          recog.current = listen({
            continuous: true,
            onText: (text, final) => final && text && setMine((m) => [...m, text]),
            onEnd: () => { if (stream.current) start() },
          })
        }
        start()
      }
    } catch {
      toast(t('common.micDenied'), 'warning')
    }
  }

  function sendMessage(e: FormEvent) {
    e.preventDefault()
    const text = message.trim()
    if (!text) return
    // AC-15: contact details are never sent; the attempt is logged as an M2 signal on the server.
    if (containsContactInfo(text)) {
      setChat((c) => [...c, { id: uid(), from: 'system', text: t('live.contactBlocked') }])
      setMessage('')
      return
    }
    conn.current?.send({ type: 'chat', text })
    setChat((c) => [...c, { id: uid(), from: 'me', text }])
    setMine((m) => [...m, text])
    setMessage('')
  }

  function next() {
    const check = skipCooldown(progress.get().skipHistory)
    if (!check.allowed) {
      progress.update((d) => {
        d.skipHistory = check.history
        d.cooldownUntil = check.until
      })
      cleanup()
      setPhase('lobby')
      return
    }
    progress.update((d) => (d.skipHistory = check.history))
    startedAt.current = 0
    closeVoice()
    setSession(null)
    setChat([])
    setWait(0)
    setPhase('queue')
    conn.current?.send({ type: 'next' })
  }

  async function endCall(reason: 'normal' | 'report' | 'block') {
    const seconds = startedAt.current ? Math.round((Date.now() - startedAt.current) / 1000) : 0
    const current = sessionRef.current
    setDuration(seconds)
    conn.current?.send({ type: 'leave' })
    cleanup()
    if (reason === 'normal') setPhase(startedAt.current ? 'feedback' : 'lobby')
    if (reason === 'normal' && startedAt.current) void segmentsDone.current.then(analysePieces)
    if (current && seconds > 20) logActivity('live', { speakingSec: Math.round(seconds * 0.45), meta: current.id })
  }

  async function submitReport() {
    if (!session) return
    try {
      const report = await api.safety.report({ callId: session.id, reportedId: session.partner.id, reportedName: session.partner.name, category, comment: comment.trim() || undefined, withEvidence: true })
      await api.safety.block(session.partner.id, session.partner.name)
      setReportNumber(report.number)
      setReportOpen(false)
      await endCall('report')
      setPhase('reported')
    } catch {
      toast(t('common.error'), 'danger')
    }
  }

  async function block() {
    if (!session) return
    await api.safety.block(session.partner.id, session.partner.name)
    toast(t('live.blocked', { name: session.partner.name }), 'success')
    await endCall('block')
    setPhase('lobby')
  }

  async function saveFeedback() {
    if (!session) return
    const corrections = mine.flatMap((m) => findCorrections(m)).slice(0, 5)
    const vocab = [...new Set(mine.flatMap((m) => splitWords(m)).filter((w) => w.length >= 8))].slice(0, 5)
    vocab.forEach((w) => addVocab(w, '', 'call'))
    progress.update((d) =>
      d.calls.unshift({ id: session.id, partnerName: session.partner.name, country: session.partner.country, at: now(), durationSec: duration, rating, feedback: { notes: [], words: vocab, corrections } }),
    )
    if (rating) await api.match.rate(session.id, rating).catch(() => {})
    toast(t('live.thanks'), 'success')
    setSession(null)
    setPhase('lobby')
  }

  // ---------- Views ----------
  if (phase === 'reported') {
    return (
      <div className="narrow">
        <Card className="center">
          <span className="iconbox big"><Icon name="shield" /></span>
          <h1>{t('live.reportedTitle')}</h1>
          <p className="lead">{t('live.reportedText', { number: reportNumber })}</p>
          <div className="actions center">
            <ButtonLink to="/safety" variant="secondary">{t('live.myReports')}</ButtonLink>
            <Button onClick={() => { setSession(null); setPhase('lobby') }}>{t('live.backToLobby')}</Button>
          </div>
        </Card>
      </div>
    )
  }

  if (phase === 'feedback' && session) {
    const corrections = mine.flatMap((m) => findCorrections(m)).slice(0, 5)
    const wordTotal = mine.reduce((s, m) => s + splitWords(m).length, 0)
    return (
      <div className="narrow">
        <Card>
          <h1>{t('live.feedbackTitle')}</h1>
          <p className="muted">{t('live.feedbackLead', { name: session.partner.name })}</p>
          <div className="grid-3">
            <Stat icon="clock" label={t('tutor.duration')} value={formatClock(duration)} />
            <Stat icon="mic" label={t('tutor.wordsSpoken')} value={wordTotal || '—'} />
            <Stat icon="globe" label={t('live.partner')} value={`${flagOf(session.partner.flag)}${country(session.partner.country)}`} />
          </div>
          <h3>{t('live.rate')}</h3>
          <div className="stars" role="radiogroup" aria-label={t('live.rate')}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} className={cx('star', n <= rating && 'is-on')} onClick={() => setRating(n)} aria-label={String(n)}>
                <Icon name="star" />
              </button>
            ))}
          </div>
          <div className="row-between"><h3>{t('live.aiFeedback')}</h3><AiBadge demo /></div>
          {!feedbackOn ? (
            <Banner tone="info">{t('tutor.feedbackOff')}</Banner>
          ) : !mine.length ? (
            <p className="muted">{analysing ? t('live.analysing') : serverStt || canRecognise() ? t('live.noSpeechCaptured') : t('live.noRecognition')}</p>
          ) : corrections.length ? (
            <ul className="corrections">{corrections.map((c, i) => <li key={i}><s lang="en">{c.original}</s> <Icon name="next" /> <b lang="en">{c.corrected}</b></li>)}</ul>
          ) : (
            <p className="muted">{t('tutor.noCorrections')}</p>
          )}
          <p className="muted small">{t('live.ownSpeechOnly')}</p>
          <div className="actions">
            <Button onClick={saveFeedback}>{t('common.finish')}</Button>
          </div>
        </Card>
      </div>
    )
  }

  if ((phase === 'matched' || phase === 'active') && session) {
    const tp = TOPICS[topic]
    const p = session.partner
    return (
      <div className="call">
        <div className="call-main">
          <div className={cx('call-stage', (videoState === 'on' || camera || partnerCamera) && 'pip')}>
            <div className={cx('call-tile partner', partnerCamera && remoteVideo && 'has-video', remoteLevel > 0.08 && partnerMic && 'is-speaking')}>
              {partnerCamera && remoteVideo ? <video ref={remoteVideoEl} className="call-video" autoPlay playsInline muted /> : <span className="avatar xl">{p.name.slice(0, 1)}</span>}
              <div className="call-tile-info">
                <b>{flagOf(p.flag)}{p.name}</b>
                <small>{country(p.country)} · {p.level} · {t(`goals.${p.goal}`)}</small>
                <span className="call-badges">
                  {videoState === 'on' ? <Badge tone="info" icon="video">{t('live.videoOn')}</Badge> : <Badge tone="neutral" icon="mic">{t('live.voiceOnly')}</Badge>}
                  {!partnerMic ? <Badge tone="warning" icon="micOff">{t('live.partnerMuted')}</Badge> : remoteLevel > 0.08 ? <Badge tone="success" icon="speaker">{t('live.speaking')}</Badge> : null}
                  {voiceState === 'connecting' ? <Badge tone="neutral">{t('live.voiceConnecting')}</Badge> : voiceState === 'reconnecting' ? <Badge tone="warning">{t('live.voiceReconnectingShort')}</Badge> : null}
                </span>
              </div>
            </div>
            <div className={cx('call-tile me', camera && 'has-video')}>
              {camera ? <video ref={localVideo} className="call-video mirror" autoPlay playsInline muted /> : <span className="avatar">{user.name.slice(0, 1)}</span>}
              <div className="call-tile-info">
                <b>{t('live.you')}</b>
                <span className="level-bar" aria-hidden="true"><span style={{ width: `${Math.round(level * 100)}%` }} /></span>
                <small>{mic ? t('live.micOn') : t('live.micOff')}</small>
              </div>
            </div>
            {phase === 'active' ? <span className={cx('call-timer', left < 60 && 'is-low')}><Icon name="clock" /> {formatClock(left)}</span> : null}
          </div>

          {phase === 'matched' ? (
            <Card className="match-card">
              <h2>{t('live.matchedTitle', { name: p.name })}</h2>
              <h3 className="small-title">{t('live.whyPartner')}</h3>
              <ul className="reasons">
                {session.reasons.map((r) => (
                  <li key={r.key}><Icon name="check" /> {t(`live.reasons.${r.key}`, { value: reasonValue(r.key, r.value) })}</li>
                ))}
              </ul>
              <Banner tone="info">{t('live.beforeCall')} {t('live.headphonesHint')}</Banner>
              <div className="actions">
                <Button size="lg" icon="mic" onClick={startCall}>{t('live.join')}</Button>
                <Button variant="ghost" onClick={next}>{t('live.skip')}</Button>
              </div>
            </Card>
          ) : (
            <div className="call-controls">
              <Button variant={mic ? 'secondary' : 'primary'} icon={mic ? 'mic' : 'micOff'} onClick={() => toggleMic()}>{mic ? t('live.mute') : t('live.unmute')}</Button>
              {videoState === 'on' ? (
                <Button variant={camera ? 'secondary' : 'primary'} icon="video" onClick={() => void enableCamera(!camera)}>{camera ? t('live.cameraOff') : t('live.cameraOn')}</Button>
              ) : (
                <Button
                  variant="secondary"
                  icon="video"
                  disabled={videoState === 'pending' || videoState === 'declined'}
                  title={videoState === 'declined' ? t('live.videoDeclined') : undefined}
                  onClick={requestVideo}
                >
                  {videoState === 'pending' ? t('live.videoPending') : t('live.video')}
                </Button>
              )}
              <Button variant="secondary" icon="plus" disabled={extendState !== 'none'} onClick={() => { setExtendState('pending'); conn.current?.send({ type: 'extend' }) }}>{t('live.extend')}</Button>
              <Button variant="secondary" icon="next" onClick={next}>{t('live.next')}</Button>
              <Button variant="danger" icon="flag" onClick={() => setReportOpen(true)}>{t('live.report')}</Button>
              <Button variant="ghost" icon="block" onClick={block}>{t('live.block')}</Button>
              <Button variant="primary" icon="phoneOff" onClick={() => endCall('normal')}>{t('live.end')}</Button>
            </div>
          )}
          {needT2 ? (
            <Banner tone="warning" title={t('live.videoNeedT2Title')}>
              <p>{t('live.videoNeedT2Text', { level: user.trustLevel })}</p>
              <div className="actions">
                {devTrust ? <Button size="sm" icon="video" onClick={async () => { if (await becomeT2()) { setNeedT2(false); setVideoState('pending'); conn.current?.send({ type: 'video_request' }) } }}>{t('live.videoEnableT2')}</Button> : null}
                <Button size="sm" variant="ghost" onClick={() => setNeedT2(false)}>{t('common.close')}</Button>
              </div>
            </Banner>
          ) : null}
          {videoAsk ? (
            <Banner tone="brand" title={t('live.videoAskTitle', { name: p.name })}>
              <p>{videoAsk.locked ? t('live.videoAskLocked') : t('live.videoAskText')}</p>
              <div className="actions">
                {!videoAsk.locked ? (
                  <Button size="sm" icon="video" onClick={() => answerVideo(true)}>{t('live.videoAccept')}</Button>
                ) : devTrust ? (
                  <Button size="sm" icon="video" onClick={async () => { if (await becomeT2()) answerVideo(true) }}>{t('live.videoEnableT2Accept')}</Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={() => answerVideo(false)}>{t('live.videoDecline')}</Button>
              </div>
            </Banner>
          ) : null}
          {phase === 'active' && session.demo ? <p className="muted small center-text"><Icon name="info" /> {t('live.videoDemoHint')}</p> : phase === 'active' && !ownVideoOk ? <p className="muted small center-text"><Icon name="lock" /> {t('live.videoLocked')}</p> : null}
        </div>

        <aside className="call-side">
          <Card className="topic-card">
            <p className="eyebrow">{t('live.topic')} · <span lang="en">{tp.theme}</span></p>
            <p className="topic-text" lang="en">{tp.prompt}</p>
            <div className="chips">{tp.helpers.map((h) => <span key={h} className="chip" lang="en">{h}</span>)}</div>
            <button type="button" className="link-btn small" onClick={() => setTopic((topic + 1) % TOPICS.length)}><Icon name="refresh" /> {t('live.nextTopic')}</button>
          </Card>
          <Card className="chat-card">
            <div className="row-between">
              <h3>{t('live.chat')}</h3>
              <span className="row-gap">
                {session.demo ? <label className="check-row small"><input type="checkbox" checked={partnerVoice} onChange={(e) => { setPartnerVoice(e.target.checked); if (!e.target.checked) stopSpeaking() }} /> {t('live.partnerVoice')}</label> : null}
                <label className="check-row small"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> {t('live.captions')}</label>
              </span>
            </div>
            <div className="mini-chat" aria-live="polite">
              {chat.filter((c) => c.from !== 'partner' || captions).map((c) => (
                <p key={c.id} className={`line ${c.from}`}>
                  {c.from === 'partner' ? <b>{p.name}: </b> : c.from === 'me' ? <b>{t('live.you')}: </b> : <Icon name="shield" />}
                  <span lang={c.from === 'system' ? undefined : 'en'}>{c.text}</span>
                  {c.from === 'partner' ? <button type="button" className="icon-btn tiny" onClick={() => speak(c.text)} aria-label={t('common.listen')}><Icon name="speaker" /></button> : null}
                </p>
              ))}
              {!captions ? <p className="muted tiny">{t('live.captionsHint')}</p> : null}
            </div>
            {phase === 'active' ? (
              <form className="inline-form" onSubmit={sendMessage}>
                <input lang="en" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('live.typeMessage')} aria-label={t('live.typeMessage')} maxLength={300} />
                <Button type="submit" size="sm" icon="next" aria-label={t('tutor.send')} />
              </form>
            ) : null}
          </Card>
          {api.mode === 'mock' ? <Banner tone="brand" title={t('common.demoMode')}>{t('live.demo')}</Banner> : null}
        </aside>

        <Modal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title={t('live.reportTitle')}
          footer={
            <>
              <Button variant="ghost" onClick={() => setReportOpen(false)}>{t('common.cancel')}</Button>
              <Button variant="danger" icon="flag" onClick={submitReport}>{t('live.sendReport')}</Button>
            </>
          }
        >
          <p className="muted">{t('live.reportLead')}</p>
          <div className="radio-list">
            {CATEGORIES.map((c) => (
              <label key={c} className={cx('radio-card', category === c && 'is-active')}>
                <input type="radio" name="category" checked={category === c} onChange={() => setCategory(c)} />
                <span><b>{t(`safety.categories.${c}`)}</b></span>
              </label>
            ))}
          </div>
          <Field label={t('live.reportComment')}><textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} /></Field>
          <p className="muted small">{t('live.reportEvidence')}</p>
        </Modal>
      </div>
    )
  }

  if (phase === 'queue') {
    return (
      <div className="narrow">
        <Card className="queue center">
          <div className="pulse"><Icon name="people" /></div>
          <h1>{t('live.searching')}</h1>
          <p className="lead">{t('live.waiting', { s: wait })}</p>
          <p className="muted">{t('live.queueHint')}</p>
          <Button variant="secondary" onClick={() => { cleanup(); setPhase('lobby') }}>{t('common.cancel')}</Button>
        </Card>
      </div>
    )
  }

  // Lobby
  return (
    <div>
      <PageHeader eyebrow={t('live.eyebrow')} title={t('live.title')} lead={t('live.lead')} />
      <div className="grid-2">
        <Card>
          <h2>{t('live.findTitle')}</h2>
          <Field label={t('live.goal')}>
            <select value={goal} onChange={(e) => setGoal(e.target.value as typeof goal)}>
              {(['ielts', 'work', 'travel', 'conversation', 'study'] as const).map((g) => <option key={g} value={g}>{t(`goals.${g}`)}</option>)}
            </select>
          </Field>
          <p className="muted small">{t('live.levelNote', { level: user.cefr ?? 'B1' })}</p>
          {!ent?.limits.partnerFilters ? <p className="muted small"><Icon name="crown" /> {t('live.filtersPremium')}</p> : null}
          <label className="check-row">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            <span>{t('live.ack')}</span>
          </label>
          {cooldown ? <Banner tone="warning" title={t('live.cooldownTitle')}>{t('live.cooldownText', { time: formatClock(cooldown) })}</Banner> : null}
          {callsLeft === 0 ? (
            <Banner tone="info" title={t('live.limitTitle')} action={<ButtonLink to="/premium" size="sm" icon="crown">Premium</ButtonLink>}>{t('live.limitText', { limit: callLimit ?? 0 })}</Banner>
          ) : null}
          <Button size="lg" icon="people" onClick={find} disabled={!ack || !!cooldown || callsLeft === 0}>{t('live.find')}</Button>
          {callsLeft != null ? <p className="muted small">{t('live.callsLeft', { count: callsLeft })}</p> : null}
        </Card>
        <div className="stack">
          <Card>
            <h3><Icon name="clock" /> {t('live.hoursTitle')}</h3>
            <p className="muted">{t('live.hoursText')}</p>
            <div className="chips">{SPEAKING_HOURS.map((h) => <Badge key={h.start} tone={inHours ? 'success' : 'neutral'}>{h.start}–{h.end}</Badge>)}</div>
            {inHours ? <p className="small"><Badge tone="success">{t('live.hoursNow')}</Badge></p> : null}
          </Card>
          <Card>
            <h3><Icon name="shield" /> {t('live.rulesTitle')}</h3>
            <ul className="check-list">
              <li><Icon name="check" /> {t('live.rule1')}</li>
              <li><Icon name="check" /> {t('live.rule2')}</li>
              <li><Icon name="check" /> {t('live.rule3')}</li>
              <li><Icon name="check" /> {t('live.rule4')}</li>
              <li><Icon name="check" /> {t('live.rule5')}</li>
            </ul>
            <p className="small">{t('live.trustLevel', { level: user.trustLevel })}</p>
          </Card>
        </div>
      </div>
    </div>
  )
}
