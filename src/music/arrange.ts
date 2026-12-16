import { isNote, type BoundKey, type Hand, type NoteKey } from './board'
import type { Role, Tone } from './midi'
import { chordWindow } from '../../config/practice.json'
import rules from '../../config/instrument.json'

export type Hands = Hand | 'both' | 'listen'
export type Target = Tone & { key: NoteKey, ghost?: boolean }
export type Chord = { time: number, targets: Target[], ghosts: Target[], backing: Tone[] }
export type Arrangement = { chords: Chord[], assisted: number }
const split = rules.lowestPitch + rules.leftColumns.length * rules.columnStep

function candidates(keys: NoteKey[], pitch: number, hand: Hand) {
  const distance = (k: NoteKey) => Math.abs(k.pitch - pitch)
  return keys.filter(k => k.hand === hand && (k.pitch - pitch) % 12 === 0)
    .sort((a, b) => distance(a) - distance(b))
}

function assign(chord: Chord, tone: Tone, hand: Hand, keys: NoteKey[]) {
  const options = candidates(keys, tone.pitch, hand)
  const key = options.find(k => chord.targets.every(target =>
    target.key.hand !== hand || target.key.finger !== k.finger))
  if (!key) return false
  chord.targets.push({ ...tone, key, time: chord.time, pitch: key.pitch })
  return true
}

function route(tone: Tone, role: Exclude<Role, 'mute' | 'split'>, hands: Hands, keys: NoteKey[], chord: Chord) {
  if (role === 'app' || (hands !== 'both' && hands !== role)) {
    chord.backing.push(tone)
    if (role !== 'app') addGhost(tone, role, keys, chord)
    return 0
  }
  if (assign(chord, tone, role, keys)) return 0
  chord.backing.push(tone)
  return 1
}

function addGhost(tone: Tone, hand: Hand, keys: NoteKey[], chord: Chord) {
  const key = candidates(keys, tone.pitch, hand)[0]
  if (!key || chord.ghosts.some(t => t.key.x === key.x)) return
  chord.ghosts.push({ ...tone, key, pitch: key.pitch, time: chord.time, ghost: true })
}

function trimOverlaps(chords: Chord[]) {
  const held = new Map<string, Target>()
  for (const chord of chords) {
    for (const note of chord.targets) {
      const finger = note.key.hand + note.key.finger
      const previous = held.get(finger)
      if (previous) previous.duration = Math.min(previous.duration, note.time - previous.time)
      held.set(finger, note)
    }
  }
}

export function arrange(notes: Tone[], roles: Role[], hands: Hands, board: BoundKey[]): Arrangement {
  const keys = board.filter(isNote)
  const mappedHands = new Map(keys.map(key => [key.pitch, key.hand]))
  const chords: Chord[] = []
  let assisted = 0
  for (const tone of notes) {
    const role = roles[tone.track]!
    if (role === 'mute') continue
    let chord = chords.at(-1)
    if (!chord || tone.time - chord.time > chordWindow) {
      chord = { time: tone.time, targets: [], ghosts: [], backing: [] }
      chords.push(chord)
    }
    const part = role === 'split' ? mappedHands.get(tone.pitch) ?? (tone.pitch < split ? 'left' : 'right') : role
    assisted += route(tone, part, hands, keys, chord)
  }
  trimOverlaps(chords)
  return { chords, assisted }
}
