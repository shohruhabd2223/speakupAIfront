import { canRecognise, levelMeter, listen, startRecording, toWav, type Listener } from './media'

export interface CaptureResult {
  /** Original recording (webm/ogg) for playback */
  blob: Blob
  /** 16 kHz mono WAV for the server recogniser (null if the browser cannot decode the recording) */
  wav: Blob | null
  /** What the browser recogniser heard (empty when it is not available) */
  browserText: string
  seconds: number
  /** True when any sound above the noise floor was captured */
  heardSound: boolean
}

export interface VoiceCapture {
  /** Stops now and returns the result. */
  stop(): Promise<CaptureResult>
  cancel(): void
  /** Resolves when the capture ends by itself (silence after speech or the time limit) or by stop(). */
  done: Promise<CaptureResult>
}

interface Options {
  /** Hard limit in seconds */
  maxSec?: number
  /** Stop automatically after this many seconds of silence once the learner has started speaking */
  silenceSec?: number
  onLevel?(level: number): void
  /** Live (interim) text from the browser recogniser, when it exists */
  onInterim?(text: string): void
}

const SPEECH_LEVEL = 0.12
const SILENCE_LEVEL = 0.06

/**
 * Records the microphone until the learner stops, goes quiet after speaking, or the time runs out.
 * Pauses while thinking do not cut the answer: the browser recogniser runs in continuous mode and
 * the recording itself goes to the server recogniser (Whisper) when it is available.
 */
export async function captureVoice(opts: Options = {}): Promise<VoiceCapture> {
  const maxSec = opts.maxSec ?? 60
  const silenceSec = opts.silenceSec ?? 2.5
  const recording = await startRecording()
  const began = Date.now()
  let spoke = false
  let quietSince = 0
  let finished: Promise<CaptureResult> | null = null
  let resolveDone: (r: CaptureResult) => void = () => {}
  const done = new Promise<CaptureResult>((r) => (resolveDone = r))

  // Browser recogniser: continuous, restarted if it ends early, joined into one text.
  let finalText = ''
  let interim = ''
  let listener: Listener | null = null
  let active = true
  const startListening = () => {
    if (!active || !canRecognise()) return
    listener = listen({
      continuous: true,
      onText: (text, isFinal) => {
        if (isFinal) {
          finalText = `${finalText} ${text}`.trim()
          interim = ''
        } else interim = text
        opts.onInterim?.(`${finalText} ${interim}`.trim())
      },
      onEnd: () => {
        if (active) startListening()
      },
    })
  }
  startListening()

  const stopMeter = levelMeter(recording.stream, (level) => {
    opts.onLevel?.(level)
    const now = Date.now()
    if (level > SPEECH_LEVEL) {
      spoke = true
      quietSince = 0
    } else if (spoke && level < SILENCE_LEVEL) {
      quietSince ||= now
      if (now - quietSince > silenceSec * 1000) void finish()
    }
    if (now - began > maxSec * 1000) void finish()
  })

  function finish(): Promise<CaptureResult> {
    if (finished) return finished
    active = false
    stopMeter()
    listener?.stop()
    finished = (async () => {
      const blob = await recording.stop()
      // give the browser recogniser a moment to deliver its last final result
      await new Promise((r) => setTimeout(r, 350))
      const wav = await toWav(blob).catch(() => null)
      const result: CaptureResult = {
        blob,
        wav,
        browserText: `${finalText} ${interim}`.trim(),
        seconds: Math.round((Date.now() - began) / 1000),
        heardSound: spoke,
      }
      resolveDone(result)
      return result
    })()
    return finished
  }

  return {
    stop: finish,
    cancel: () => {
      active = false
      stopMeter()
      listener?.stop()
      recording.cancel()
    },
    done,
  }
}

/**
 * Turns a capture into text: the server recogniser (Whisper) when it is available, otherwise the browser's.
 * Returns '' when nothing was understood.
 */
export async function recognise(result: CaptureResult, serverStt: boolean, transcribe: (wav: Blob) => Promise<{ text: string }>): Promise<string> {
  if (serverStt && result.wav) {
    try {
      const { text } = await transcribe(result.wav)
      if (text.trim()) return text.trim()
    } catch {
      /* fall back to the browser text */
    }
  }
  return result.browserText
}

/**
 * Cuts an already open microphone stream into short recordings (for after-call feedback).
 * It reuses the call's own audio track, so the microphone is never opened a second time:
 * a second capture (for example the browser recogniser) makes the call audio choppy.
 * Returns a function that stops recording; the last piece is still delivered.
 */
export function recordSegments(stream: MediaStream, segmentSec: number, onSegment: (blob: Blob) => void): () => Promise<void> {
  if (typeof MediaRecorder === 'undefined') return () => Promise.resolve()
  const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m))
  let recorder: MediaRecorder | null = null
  let active = true
  let timer = 0
  let finished: () => void = () => {}
  const done = new Promise<void>((r) => (finished = r))
  const begin = () => {
    if (!active || !stream.active) return finished()
    const chunks: Blob[] = []
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    rec.onstop = () => {
      if (chunks.length) onSegment(new Blob(chunks, { type: rec.mimeType }))
      if (active) begin()
      else finished()
    }
    rec.start()
    recorder = rec
    timer = window.setTimeout(() => rec.state === 'recording' && rec.stop(), segmentSec * 1000)
  }
  begin()
  // Resolves once the last piece has been handed over.
  return () => {
    active = false
    window.clearTimeout(timer)
    if (recorder?.state === 'recording') recorder.stop()
    else finished()
    return done
  }
}

/** Sends one recorded piece to the server recogniser; resolves to its text ('' when nothing was said). */
export async function transcribePiece(blob: Blob, transcribe: (wav: Blob) => Promise<{ text: string }>): Promise<string> {
  try {
    const wav = await toWav(blob)
    return (await transcribe(wav)).text.trim()
  } catch {
    return ''
  }
}
