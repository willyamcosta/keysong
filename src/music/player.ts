import { initialPreset, presetFor } from './presets'
import { layoutId, type KeyboardChoice, type LayoutId, type UserId } from './layoutCodec'
import { AudioEngine, type AudioStatus, type Instrument } from '../audio'
import { arrange, type Hands, type Target } from './arrange'
import { isNote, type BoundKey, type NoteKey } from './board'
import type { Role, Song } from './midi'
import { Session, type Mode } from './session'
import { audio } from '../audio/config'
import config from '../../config/practice.json'

export type Voice = Instrument | 'midi'
type Input = 'keyboard' | 'button' | number
type Held = { key: NoteKey, sources: Set<Input>, target?: Target, rejected?: boolean, release?: () => void }
const sessionFields = ['mode', 'hands', 'roles', 'keys'] as const

function sameFinger(a: NoteKey, b: NoteKey) {
  if (a.hand !== b.hand) return false
  return a.finger === b.finger
}

const freePlay: Song = {
  id: '', title: 'Free play', composer: '', bpm: 0, duration: 0, parts: [], notes: []
}

export class Player {
  private listeners = new Set<() => void>()
  private version = 0
  private lastFrame = 0
  private animation = 0
  private audio = new AudioEngine(status => { this.status = status; this.update() })
  private generation = 0
  private instruments: Instrument[] = []
  status: AudioStatus = { state: 'loading', message: 'Loading samples…' }
  song: Song
  private keyboards = new Map<LayoutId, KeyboardChoice>()
  layoutSaved = true
  activeLayout: LayoutId = initialPreset.id
  preset: KeyboardChoice['preset'] = initialPreset.id
  keys = initialPreset.keys
  layer: KeyboardChoice['layer'] = null
  hands: Hands = 'both'
  mode: Mode = 'learn'
  volume = config.volume
  voice: Voice = 'piano'
  roles: Role[] = []
  programs: Instrument[] = []
  held = new Map<string, Held>()
  session!: Session
  assisted = 0
  missingPart = false

  constructor(song: Song = freePlay, hands: Hands = 'both') {
    this.song = song
    this.audio.setVolume(this.volume)
    this.select(song, hands)
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  snapshot = () => this.version

  private update() {
    this.version++
    this.listeners.forEach(listener => listener())
  }

  select(song: Song, hands = this.hands) {
    this.song = song
    this.roles = song.parts.map(part => part.role)
    this.programs = song.parts.map(part => part.drums ? 'drums' : part.program)
    const mode = this.mode === 'free' ? 'learn' : this.mode
    this.configure({ mode: song.id ? mode : 'free', hands })
  }

  get keyboardName() {
    const profile = this.keyboards.get(this.activeLayout)?.profile
    return profile?.name ?? (this.preset === 'custom' ? 'Custom' : presetFor(this.preset).short)
  }

  get layerName() {
    const title = this.keyboards.get(this.activeLayout)?.title
    return title ?? (typeof this.layer === 'number' ? 'Layer ' + this.layer : undefined)
  }

  keyboardFor(id: LayoutId): KeyboardChoice | undefined {
    const saved = this.keyboards.get(id)
    if (saved || id !== this.activeLayout) return saved
    return { preset: this.preset, keys: this.keys, layer: this.layer }
  }

  get customLayouts() {
    return [...this.keyboards.values()].filter(choice => choice.profile)
  }

  setKeyboard(choice: KeyboardChoice, remove?: UserId, saved = true) {
    this.layoutSaved = saved
    if (remove) this.keyboards.delete(remove)
    this.activeLayout = layoutId(choice)
    this.keyboards.set(this.activeLayout, choice)
    this.preset = choice.preset
    if (this.keys === choice.keys && this.layer === choice.layer) return this.update()
    this.configure({ keys: choice.keys, layer: choice.layer }, true)
  }

  configure(changes: Partial<Pick<Player, 'mode' | 'hands' | 'roles' | 'keys' | 'layer' | 'programs' | 'voice'>>, keepTime = false) {
    const previous = this.session
    if (previous) this.pause()
    const reuse = keepTime && previous && sessionFields.every(key => changes[key] === undefined || changes[key] === this[key])
    Object.assign(this, changes)
    this.loadSounds()
    if (reuse) return this.update()
    const { chords, assisted } = arrange(this.song.notes, this.roles, this.hands, this.keys)
    this.assisted = assisted
    this.missingPart = this.hands !== 'listen' && !chords.some(chord => chord.targets.length)
    this.session = new Session(chords, this.song.duration, this.mode, (tone, delay, duration) => {
      this.audio.start(tone.pitch, this.instruments[tone.track], tone.velocity, delay, duration)
    })
    this.session.speed = previous?.speed ?? config.initialSpeed
    if (keepTime && previous) this.session.seek(previous.time)
    this.update()
  }

  private loadSounds() {
    const voice = this.voice
    this.instruments = this.programs.map(program => voice === 'midi' || program === 'drums' ? program : voice)
    const active = this.mode === 'free'
      ? [...new Set(this.keys.filter(isNote).map(key => this.defaultVoice(key)))]
      : this.instruments.filter((_, i) => this.roles[i] !== 'mute')
    void this.audio.load(active)
  }

  setSpeed(speed: number) {
    const running = this.session.running
    this.pause()
    this.session.speed = speed
    if (running) this.play()
    this.update()
  }

  get sustain() {
    const { sustain } = this.audio
    return sustain
  }

  toggleSustain() {
    this.audio.sustain = !this.audio.sustain
    this.update()
  }

  setVolume(volume: number) {
    this.volume = volume
    this.audio.setVolume(volume)
    this.update()
  }

  play() {
    if (this.session.running && this.mode !== 'tap') return this.pause()
    void this.audio.resume()
    if (this.mode === 'tap') this.session.tap()
    else {
      const seconds = audio.countIn.ticks * 60 / (this.song.bpm * this.session.speed)
      this.session.start(seconds)
      if (this.session.time < 0) this.audio.countIn(-this.session.time / this.session.speed)
    }
    this.animate()
    this.update()
  }

  pause() {
    if (this.animation) this.advance(performance.now())
    this.generation++
    cancelAnimationFrame(this.animation)
    this.animation = 0
    this.session.pause()
    this.held.clear()
    this.audio.stop()
    this.update()
  }

  seek(time: number) {
    this.pause()
    this.session.seek(time)
    this.update()
  }

  move(step: number) {
    this.pause()
    this.session.move(step)
    this.update()
  }

  holdRemaining(code: string) {
    const note = this.held.get(code)?.target
    if (!note?.duration || this.mode !== 'learn') return 0
    const elapsed = Math.max(0, this.session.time - note.time)
    return Math.max(0, 1 - elapsed / note.duration)
  }

  get lift() {
    if (this.mode !== 'learn') return []
    const { remaining, approaching } = this.session
    return [...this.held.values()].filter(({ key, rejected }) => rejected ||
      (!approaching && remaining.some(note => sameFinger(key, note.key)))).map(h => h.key)
  }

  private blocked(key: NoteKey) {
    if (this.mode !== 'learn') return false
    return [...this.held.values()].some(held => held.rejected || sameFinger(held.key, key))
  }

  get listening() {
    return this.hands === 'listen' && (this.mode === 'learn' || this.mode === 'timed')
  }

  down(key: BoundKey, source: Input = 'keyboard') {
    if (!isNote(key) || this.listening) return
    const existing = this.held.get(key.code)
    if (existing) { existing.sources.add(source); return }
    const held: Held = { key, sources: new Set([source]), rejected: this.blocked(key) }
    this.held.set(key.code, held)
    if (this.mode === 'tap' || (this.mode === 'timed' && !this.session.running)) return this.play()
    if (this.animation) this.advance(performance.now())
    const wasRunning = this.session.running
    const target = held.rejected ? undefined : this.session.press(key.code)
    if (target || this.mode === 'free') {
      if (target) held.target = target
      const voice = target ? this.instruments[target.track] : this.defaultVoice(key)
      void this.startNote(held, voice, this.audio.resume())
    } else if (!wasRunning && this.session.running) {
      void this.audio.resume()
    } else held.rejected = true
    this.animate()
    this.update()
  }

  private defaultVoice(key: NoteKey) {
    if (this.voice !== 'midi') return this.voice
    const track = this.roles.indexOf(key.hand)
    return this.programs[track] ?? this.programs[this.roles.indexOf('split')] ?? 'piano'
  }

  private async startNote(held: Held, voice: Instrument | undefined, ready: Promise<void>) {
    const generation = this.generation
    await ready
    if (this.generation !== generation) return
    held.release = this.audio.start(held.key.pitch, voice)
    if (this.held.get(held.key.code) !== held) held.release()
  }

  up(code: string, source: Input = 'keyboard') {
    const held = this.held.get(code)
    if (!held?.sources.delete(source) || held.sources.size) return
    this.session.release(code)
    held.release?.()
    this.held.delete(code)
    this.update()
  }

  private animate() {
    if (this.animation || !this.session.running || this.session.waiting || this.mode === 'tap') return
    this.lastFrame = performance.now()
    this.animation = requestAnimationFrame(this.frame)
  }

  private advance(now: number) {
    const elapsed = Math.max(0, now - this.lastFrame)
    this.session.tick(elapsed / 1000)
    this.lastFrame += elapsed
  }

  private frame = (now: number) => {
    const time = this.session.time
    this.advance(now)
    if (time !== this.session.time || !this.session.running) this.update()
    this.animation = this.session.running && !this.session.waiting ? requestAnimationFrame(this.frame) : 0
  }
}
