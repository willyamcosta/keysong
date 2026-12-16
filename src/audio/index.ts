import type { Smplr } from 'smplr'
import { audio } from './config'
import { openInstrument, type Instrument, type SoundBank } from './instruments'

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

function loadResult(missing: SoundBank[]): AudioStatus {
  if (missing.includes('piano')) return { state: 'error', message: 'Grand piano unavailable. Reload to retry.' }
  if (missing.includes('drums')) return { state: 'warning', message: 'Some sounds unavailable. Drums muted.' }
  if (missing.some(key => typeof key === 'number')) return { state: 'warning', message: 'Soundfont unavailable. Using grand piano.' }
  if (missing.includes('held')) return { state: 'warning', message: 'Sustain unavailable. Using natural piano decay.' }
  if (missing.includes('click')) return { state: 'warning', message: 'Count-in sound unavailable.' }
  return { state: 'ready', message: 'Ready' }
}

export class AudioEngine {
  private context = new AudioContext({ latencyHint: 'interactive' })
  private master = masterGain(this.context)
  private players = new Map<SoundBank, Smplr>()
  private pending = new Map<SoundBank, Promise<void>>()
  private selection = new Set<SoundBank>()
  private countVersion = 0
  private report: (status: AudioStatus) => void
  private voice = 0
  sustain = audio.piano.sustain.enabled

  constructor(onStatus: (status: AudioStatus) => void) {
    this.report = onStatus
    void this.load(['piano'])
  }

  async resume() {
    if (this.context.state !== 'running') await this.context.resume()
    await this.pending.get('held')
  }

  async load(instruments: readonly Instrument[]) {
    const selected = new Set<SoundBank>(['click', 'piano', 'held', ...instruments])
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
    const held = this.sustain && instrument === 'piano' && duration === undefined && velocity === audio.keyVelocity
    const player = this.players.get(held ? 'held' : instrument) ?? fallback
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

  countIn(seconds: number): void {
    if (seconds <= 0 || !Number.isFinite(seconds)) return
    const version = ++this.countVersion
    const anchor = this.context.currentTime
    const schedule = () => {
      const player = this.players.get('click')
      if (!player || version !== this.countVersion) return
      const { ticks, note, velocity } = audio.countIn
      const now = this.context.currentTime
      for (let i = 0; i < ticks; i++) {
        const time = anchor + i * seconds / ticks
        if (time >= now || (i === 0 && now < anchor + seconds / ticks)) player.start({ note, velocity, time })
      }
    }
    if (this.players.has('click')) schedule()
    else void this.pending.get('click')?.then(schedule)
  }

  setVolume(value: number) {
    const level = Math.min(1, Math.max(0, value))
    const now = this.context.currentTime
    this.master.gain.setTargetAtTime(level, now, audio.volumeRamp)
  }

  stop() {
    this.countVersion++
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

  private ensureLoaded(key: SoundBank) {
    const active = this.pending.get(key)
    if (active) return active
    const promise = this.prepare(key).finally(() => this.pending.delete(key))
    this.pending.set(key, promise)
    return promise
  }

  private async prepare(key: SoundBank) {
    let player: Smplr | undefined
    try {
      if (key === 'held') await this.pending.get('piano')
      player = openInstrument(this.context, this.master, key, this.players.get('piano'))
      await player.ready
      if (player.loadProgress.loaded && this.selection.has(key)) this.players.set(key, player)
      else player.dispose()
    } catch {
      player?.dispose()
    }
  }
}
