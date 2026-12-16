import type { Smplr } from 'smplr'
import { audio } from './config'
import { openInstrument, type Instrument } from './instruments'

export { choices, programName, type Instrument } from './instruments'

export type AudioStatus = {
  state: 'loading' | 'ready' | 'warning' | 'error'
  message: string
}

function masterGain(context: AudioContext) {
  const gain = context.createGain()
  const compressor = new DynamicsCompressorNode(context, audio.compressor)
  gain.connect(compressor).connect(context.destination)
  return gain
}

function loadResult(missing: Instrument[]): AudioStatus {
  if (missing.includes('piano')) return { state: 'error', message: 'Grand piano unavailable. Reload to retry.' }
  if (missing.includes('drums')) return { state: 'warning', message: 'Some sounds unavailable. Drums muted.' }
  if (missing.length) return { state: 'warning', message: 'Soundfont unavailable. Using grand piano.' }
  return { state: 'ready', message: 'Ready' }
}

export class AudioEngine {
  private context = new AudioContext({ latencyHint: 'interactive' })
  private master = masterGain(this.context)
  private players = new Map<Instrument, Smplr>()
  private pending = new Map<Instrument, Promise<void>>()
  private selection = new Set<Instrument>()
  private report: (status: AudioStatus) => void
  private voice = 0

  constructor(onStatus: (status: AudioStatus) => void) {
    this.report = onStatus
    void this.load(['piano'])
  }

  async resume() {
    if (this.context.state !== 'running') await this.context.resume()
    await this.pending.get('piano')
  }

  async load(instruments: readonly Instrument[]) {
    const selected = new Set<Instrument>(['piano', ...instruments])
    this.selection = selected
    this.dropUnused()
    const sources = [...selected].filter(key => !this.players.has(key))
    if (sources.length) this.report({ state: 'loading', message: 'Loading samples…' })
    await Promise.all(sources.map(key => this.ensureLoaded(key)))
    if (selected !== this.selection) return
    this.report(loadResult(sources.filter(key => !this.players.has(key))))
  }

  start(note: number, instrument: Instrument = 'piano', velocity = audio.keyVelocity, delay = 0, duration?: number): () => void {
    const fallback = instrument === 'drums' ? undefined : this.players.get('piano')
    const player = this.players.get(instrument) ?? fallback
    if (!player || velocity <= 0) return () => {}
    const time = this.context.currentTime + Math.max(0, delay)
    // The live key and accompaniment can share a pitch but must release independently.
    const release = player.start({
      note, stopId: ++this.voice, duration: duration ?? null,
      time,
      velocity: Math.max(1, Math.round(Math.min(velocity, 1) * 127)),
    })
    if (delay > 0 || duration !== undefined) return release
    // A tap-hold firmware may emit down and up in the same audio quantum.
    return () => release(Math.max(time + audio.minimumTap, this.context.currentTime))
  }

  setVolume(value: number) {
    const level = Math.min(1, Math.max(0, value))
    const now = this.context.currentTime
    this.master.gain.setTargetAtTime(level, now, audio.volumeRamp)
  }

  stop() {
    for (const player of this.players.values()) player.stop()
  }

  dispose() {
    this.selection = new Set()
    this.dropUnused()
    void this.context.close()
  }

  private dropUnused() {
    for (const [key, player] of this.players) {
      if (this.selection.has(key)) continue
      player.dispose()
      this.players.delete(key)
    }
  }

  private ensureLoaded(key: Instrument) {
    const active = this.pending.get(key)
    if (active) return active
    const promise = this.prepare(key).finally(() => this.pending.delete(key))
    this.pending.set(key, promise)
    return promise
  }

  private async prepare(key: Instrument) {
    let player: Smplr | undefined
    try {
      player = openInstrument(this.context, this.master, key)
      await player.ready
      if (player.loadProgress.loaded && this.selection.has(key)) this.players.set(key, player)
      else player.dispose()
    } catch {
      player?.dispose()
    }
  }
}
