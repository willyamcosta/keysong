import type { Chord, Target } from '../music/arrange'
import { staffSeconds, staffGap } from '../../config/practice.json'
import { positionAt } from './position'

const rate = 1000 / staffSeconds
const degree = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]
export const clefs = {
  right: { middle: 41, y: 64, glyph: '\uE050' },
  left: { middle: 29, y: 190, glyph: '\uE062' }
}

export type StaffId = keyof typeof clefs

function position({ pitch, key, ghost, duration }: Target) {
  const line = Math.floor(pitch / 12) * 7 + degree[pitch % 12]!
  // A remapped key can put either hand on either staff. Middle C goes on the treble staff.
  const staff: StaffId = line < (clefs.left.middle + clefs.right.middle) / 2 ? 'left' : 'right'
  const clef = clefs[staff]
  const steps = line - clef.middle
  const accidental = degree[pitch % 12] === degree[(pitch - 1) % 12]
  return {
    staff, hand: key.hand, label: key.label, ghost, duration,
    y: clef.y - steps * 6, steps, accidental, shift: 0, markX: 0
  }
}

export type Head = ReturnType<typeof position>

function stack(heads: Head[], up: boolean) {
  let previous: Head | undefined
  for (const head of up ? heads : [...heads].reverse()) {
    if (previous && !previous.shift && Math.abs(previous.steps - head.steps) <= 1) {
      head.shift = up ? 13 : -13
    }
    previous = head
  }
  const left = Math.min(...heads.map(h => h.shift))
  const marks: number[] = []
  for (const head of heads) {
    if (!head.accidental) continue
    const free = marks.findIndex(step => head.steps - step >= 6)
    const column = free < 0 ? marks.length : free
    marks[column] = head.steps
    head.markX = left - 15 * (1 + column)
  }
}

function cluster(heads: Head[], bpm: number) {
  if (!heads.length) return
  heads.sort((a, b) => a.steps - b.steps)
  const up = heads[0]!.steps + heads.at(-1)!.steps < 0
  stack(heads, up)
  const label = heads.map(head => head.label).join(' ')
  const beats = Math.min(...heads.map(n => n.duration)) * bpm / 60
  const halfLabel = label.length * 6
  const before = Math.max(halfLabel, ...heads.map(h => 12 - Math.min(h.shift, h.markX)))
  const after = Math.max(halfLabel, ...heads.map(h => 12 + h.shift), up && beats < .85 ? 24 : 0)
  return { heads, label, beats, up, before, after }
}

export type Cluster = NonNullable<ReturnType<typeof cluster>>
type Column = { time: number, x: number } & Record<StaffId, Cluster | undefined>

export function engrave(chords: Chord[], bpm: number) {
  const score: Column[] = []
  const edge = { right: -Infinity, left: -Infinity }
  for (const { time, targets, ghosts } of chords) {
    if (!targets.length && !ghosts.length) continue
    const notes = [...targets, ...ghosts].map(position)
    const left = cluster(notes.filter(n => n.staff === 'left'), bpm)
    const right = cluster(notes.filter(n => n.staff === 'right'), bpm)
    const last = score.at(-1)
    let x = last ? last.x + (time - last.time) * rate : time * rate
    if (left) x = Math.max(x, edge.left + left.before + staffGap)
    if (right) x = Math.max(x, edge.right + right.before + staffGap)
    if (left) edge.left = x + left.after
    if (right) edge.right = x + right.after
    score.push({ time, x, left, right })
  }
  return score
}

export function scoreX(score: Column[], time: number) {
  return positionAt(score, time, rate)
}
