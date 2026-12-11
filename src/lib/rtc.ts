import type { RtcSignal } from '@/api/contract'

export type VoiceState = 'waiting' | 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'closed'

interface Options {
  iceServers: RTCIceServer[]
  /** The side that sends the offer (decided by the server). */
  initiator: boolean
  send(signal: RtcSignal): void
  onState(state: VoiceState): void
  /** Partner camera stream (or null when it stops). */
  onRemoteVideo?(stream: MediaStream | null): void
  /** Partner speaking level 0..1, about 10 times a second. */
  onRemoteLevel?(level: number): void
}

/** Speech-friendly microphone settings for calls. */
export const CALL_AUDIO: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
export const CALL_VIDEO: MediaTrackConstraints = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' }

/**
 * Peer-to-peer call between two learners: voice, and video once both agree.
 * Signalling (offer/answer/ICE) goes through /ws/match/; audio and video flow directly between the
 * browsers and are never recorded by the server. A video slot is negotiated from the start, so the
 * camera can be switched on and off later without a new negotiation.
 */
export class VoiceLink {
  private pc: RTCPeerConnection
  private audio = new Audio()
  private queued: RTCIceCandidateInit[] = []
  private localReady = false
  private partnerReady = false
  private offered = false
  private state: VoiceState = 'waiting'
  private options: Options
  private videoSender: RTCRtpSender | null = null
  private remoteStream = new MediaStream()
  private stopRemoteMeter: () => void = () => {}
  private restartTimer = 0
  private restarts = 0

  constructor(options: Options) {
    this.options = options
    this.pc = new RTCPeerConnection({ iceServers: options.iceServers })
    this.audio.autoplay = true
    this.audio.setAttribute('playsinline', '')
    if (options.initiator) {
      // Reserve a two-way video slot in the first offer.
      this.videoSender = this.pc.addTransceiver('video', { direction: 'sendrecv' }).sender
    }
    this.pc.onicecandidate = (e) => {
      if (e.candidate) options.send({ type: 'candidate', candidate: e.candidate.toJSON() })
    }
    this.pc.ontrack = (e) => {
      this.remoteStream.addTrack(e.track)
      if (e.track.kind === 'audio') {
        this.audio.srcObject = new MediaStream([e.track])
        void this.audio.play().catch(() => {})
        this.watchRemoteLevel(e.track)
      } else {
        e.track.onunmute = () => this.options.onRemoteVideo?.(new MediaStream([e.track]))
        e.track.onmute = () => this.options.onRemoteVideo?.(null)
      }
    }
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState
      if (s === 'connected') {
        this.restarts = 0
        window.clearTimeout(this.restartTimer)
        this.setState('connected')
      } else if (s === 'connecting') {
        if (this.state !== 'reconnecting') this.setState('connecting')
      } else if (s === 'disconnected') {
        // Network hiccup: wait a little, then restart ICE (only the offering side does it).
        this.setState('reconnecting')
        window.clearTimeout(this.restartTimer)
        this.restartTimer = window.setTimeout(() => void this.restartIce(), 2500)
      } else if (s === 'failed') {
        if (this.restarts < 2) void this.restartIce()
        else this.setState('failed')
      }
    }
  }

  get connectionState() {
    return this.pc.connectionState
  }

  /** Adds the microphone; call once the learner has joined the call. */
  attach(stream: MediaStream) {
    if (this.localReady) return
    stream.getAudioTracks().forEach((track) => this.pc.addTrack(track, stream))
    this.localReady = true
    void this.maybeOffer()
  }

  partnerIsReady() {
    this.partnerReady = true
    void this.maybeOffer()
  }

  async handle(signal: RtcSignal) {
    try {
      if (signal.type === 'offer' || signal.type === 'answer') {
        await this.pc.setRemoteDescription({ type: signal.type, sdp: signal.sdp })
        for (const c of this.queued.splice(0)) await this.pc.addIceCandidate(c)
        if (signal.type === 'offer') {
          // Accept the video slot in both directions so our camera can be added later.
          const video = this.pc.getTransceivers().find((t) => t.receiver.track.kind === 'video')
          if (video) {
            video.direction = 'sendrecv'
            this.videoSender = video.sender
          }
          const answer = await this.pc.createAnswer()
          await this.pc.setLocalDescription(answer)
          this.options.send({ type: 'answer', sdp: answer.sdp ?? '' })
          if (this.state !== 'reconnecting') this.setState('connecting')
        }
      } else if (signal.type === 'candidate') {
        if (this.pc.remoteDescription) await this.pc.addIceCandidate(signal.candidate)
        else this.queued.push(signal.candidate)
      }
    } catch {
      this.setState('failed')
    }
  }

  setMuted(muted: boolean) {
    this.pc.getSenders().forEach((s) => {
      if (s.track?.kind === 'audio') s.track.enabled = !muted
    })
  }

  /** Sends the camera (a video track) or stops sending it (null). */
  async setCamera(track: MediaStreamTrack | null) {
    if (!this.videoSender) return false
    await this.videoSender.replaceTrack(track)
    return true
  }

  close() {
    window.clearTimeout(this.restartTimer)
    this.stopRemoteMeter()
    this.setState('closed')
    this.videoSender?.track?.stop()
    this.pc.close()
    this.audio.srcObject = null
  }

  private async restartIce() {
    if (this.pc.connectionState === 'connected' || this.state === 'closed') return
    this.restarts++
    if (!this.options.initiator) return // the other side restarts; we answer its new offer
    try {
      const offer = await this.pc.createOffer({ iceRestart: true })
      await this.pc.setLocalDescription(offer)
      this.options.send({ type: 'offer', sdp: offer.sdp ?? '' })
    } catch {
      this.setState('failed')
    }
  }

  private watchRemoteLevel(track: MediaStreamTrack) {
    const Ctx = window.AudioContext
    if (!Ctx || !this.options.onRemoteLevel) return
    const ac = new Ctx()
    const source = ac.createMediaStreamSource(new MediaStream([track]))
    const analyser = ac.createAnalyser()
    analyser.fftSize = 512
    source.connect(analyser)
    const data = new Uint8Array(analyser.fftSize)
    const timer = window.setInterval(() => {
      analyser.getByteTimeDomainData(data)
      let sum = 0
      for (const v of data) sum += ((v - 128) / 128) ** 2
      this.options.onRemoteLevel?.(Math.min(1, Math.sqrt(sum / data.length) * 4))
    }, 100)
    this.stopRemoteMeter = () => {
      window.clearInterval(timer)
      source.disconnect()
      void ac.close()
    }
  }

  private async maybeOffer() {
    if (!this.options.initiator || !this.localReady || !this.partnerReady || this.offered) return
    this.offered = true
    try {
      const offer = await this.pc.createOffer()
      await this.pc.setLocalDescription(offer)
      this.options.send({ type: 'offer', sdp: offer.sdp ?? '' })
      this.setState('connecting')
    } catch {
      this.setState('failed')
    }
  }

  private setState(state: VoiceState) {
    if (this.state === state || this.state === 'closed') return
    this.state = state
    this.options.onState(state)
  }
}
