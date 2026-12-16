import timing from '../../config/practice.json'
import type { Chord, Target } from './arrange'
import type { Tone } from './midi'

export type Mode = 'learn' | 'timed' | 'free' | 'tap'
export type Sound = (tone: Tone, delay: number, duration: number) => void
export type Grade = 'Perfect' | 'Early' | 'Late' | 'Missed' | 'Wrong key' | ''
export type Score = { hits: number, count: number, points: number, grade: Grade }

function emptyScore(): Score {
  return {
    hits: 0, count: 0, points: 0, grade: ''
  }
}

export function lowerBound(chords: readonly { time: number }[], time: number) {
  let low = 0
  let high = chords.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (chords[mid]!.time < time) low = mid + 1
    else high = mid
  }
  return low
}

export class Session {
  time = 0
  running = false
  speed = timing.initialSpeed
  score = emptyScore()
  correction = ''
  played = new Set<Target>()
  index = 0
  private scheduled = 0
  readonly chords: Chord[]
  private readonly playable: Chord[]
  readonly duration: number
  readonly mode: Mode
  private readonly sound: Sound

  constructor(chords: Chord[], duration: number, mode: Mode, sound: Sound) {
    this.chords = chords
    this.playable = chords.filter(chord => chord.targets.length)
    this.duration = duration
    this.mode = mode
    this.sound = sound
    this.seek(0)
  }

  get finished() {
    const { time, duration } = this
    return time >= duration
  }

  get scoring() {
    return this.mode === 'timed' && this.playable.length > 0
  }

  get next() {
    const { chords, index } = this
    return chords[index]
  }

  get cue() {
    if (this.mode !== 'learn' || !this.next || this.next.targets.length) return this.next
    return this.playable[lowerBound(this.playable, this.next.time)]
  }

  get remaining() {
    const targets = this.cue?.targets ?? []
    return targets.filter(t => !this.played.has(t))
  }

  seek(seconds: number) {
    this.time = Math.max(0, Math.min(seconds, this.duration))
    this.scheduled = this.index = lowerBound(this.chords, this.time)
    this.played.clear()
    this.score = emptyScore()
    this.pause()
  }

  start(countIn = timing.countIn) {
    if (this.mode === 'free' || this.running) return
    if (this.finished) this.seek(0)
    if (this.scoring && this.time === 0) this.time = -countIn * this.speed
    this.running = true
  }

  pause() {
    this.correction = ''
    if (this.mode === 'learn') {
      const previous = this.chords[this.index - 1]
      if (previous && previous.time > this.time) this.index--
      this.next?.targets.forEach(note => this.played.delete(note))
    }
    this.running = false
    this.scheduled = lowerBound(this.chords, this.time)
  }

  move(step: number) {
    const steps = this.mode === 'learn' && this.playable.length ? this.playable : this.chords
    const upcoming = lowerBound(steps, this.time)
    const between = steps[upcoming]?.time !== this.time
    const index = upcoming + step - Number(step > 0 && between)
    const chord = steps[Math.max(0, index)]
    this.seek(chord?.time ?? this.duration)
  }

  private schedule(chord: Chord, includeTargets = false) {
    const tones = includeTargets ? [...chord.targets, ...chord.backing] : chord.backing
    for (const tone of tones) {
      const delay = Math.max(0, tone.time - this.time) / this.speed
      this.sound(tone, delay, tone.duration / this.speed)
    }
  }

  tap() {
    this.start()
    const chord = this.next
    if (!chord) return this.finish()
    this.time = chord.time
    this.schedule(chord, true)
    this.index++
    this.time = this.next?.time ?? this.duration
    if (!this.next) this.finish()
  }

  private advanceLearn(end: number) {
    while (this.next && this.next.time <= end) {
      this.time = this.next.time
      if (this.next.targets.length && this.remaining.length) return
      this.schedule(this.next)
      this.index++
    }
    this.time = end
  }

  private advanceTimed(end: number) {
    this.time = end
    const limit = end + timing.lookAhead * this.speed
    while (this.chords[this.scheduled] && this.chords[this.scheduled]!.time <= limit) {
      this.schedule(this.chords[this.scheduled++]!)
    }
    while (this.next && this.next.time < end - timing.timingWindow * this.speed) {
      for (const _ of this.remaining) this.grade('Missed', 0)
      this.index++
    }
  }

  tick(seconds: number) {
    if (!this.running || this.mode === 'tap' || this.mode === 'free') return
    const end = this.time + seconds * this.speed
    if (this.mode === 'learn') this.advanceLearn(end)
    else this.advanceTimed(end)
    if (this.correction === 'Too early' && !this.approaching) this.correction = ''
    if (this.time >= this.duration) this.finish()
  }

  private finish() {
    if (this.mode === 'timed') this.advanceTimed(Infinity)
    this.time = this.duration
    this.running = false
  }

  private grade(grade: Grade, points: number) {
    this.score.grade = grade
    this.score.count++
    this.score.points += points
    if (points) this.score.hits++
  }

  private scorePress(code: string) {
    while (this.next && !this.next.targets.length) this.index++
    const note = this.remaining.find(t => t.key.code === code)
    if (!note || Math.abs(note.time - this.time) > timing.timingWindow * this.speed) {
      this.grade('Wrong key', 0)
      return
    }
    const error = (this.time - note.time) / this.speed
    if (Math.abs(error) <= timing.perfectWindow) this.grade('Perfect', 100)
    else this.grade(error < 0 ? 'Early' : 'Late', 60)
    this.played.add(note)
    while (this.next && !this.remaining.length) this.index++
    return note
  }

  get waiting() {
    if (this.mode !== 'learn' || !this.next?.targets.length) return false
    return this.time >= this.next.time
  }

  get approaching() {
    if (this.mode !== 'learn' || !this.cue) return false
    const previous = this.chords[this.index - 1]?.time ?? 0
    const interval = this.cue.time - previous
    const tolerance = Math.min(timing.learnEarlyWindow * this.speed, interval * timing.earlyFraction)
    return this.next !== this.cue || this.cue.time - this.time > tolerance
  }

  release(code: string) {
    if (this.mode !== 'learn') return
    const note = this.next?.targets.find(t => t.key.code === code)
    if (note && this.played.delete(note)) this.correction = 'Hold together'
  }

  press(code: string) {
    if (this.finished) return
    if (this.scoring && this.running) return this.scorePress(code)
    const cue = this.cue
    if (this.mode !== 'learn' || !cue) return
    const target = this.remaining.find(t => t.key.code === code)
    if (target && this.approaching && !this.running) return this.start()
    if (!target || this.approaching) {
      this.correction = target ? 'Too early' : 'Wrong key'
      return
    }
    this.start()
    this.correction = ''
    this.played.add(target)
    if (!this.remaining.length) {
      this.schedule(cue)
      this.index++
    }
    return target
  }
}
