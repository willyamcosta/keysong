import type { Chord, Target } from '../music/arrange'
import { minimumNoteScale, staffSeconds, staffGap, staffLabelGap } from '../../config/practice.json'

const rate = 1000 / staffSeconds
export const scoreX = (time: number) => time * rate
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

function inkBounds(heads: Head[], flagged: boolean) {
  // Bravura at 48 units has a 14-unit head. Ledger lines extend five units past it.
  const radius = (head: Head) => Math.abs(head.steps) >= 6 ? 12 : 8
  const left = Math.max(...heads.map(h => h.accidental ? 7 - h.markX : radius(h) - h.shift))
  const right = Math.max(...heads.map(h => radius(h) + h.shift), flagged ? 21 : 9)
  return { left, right }
}

function cluster(heads: Head[], bpm: number) {
  if (!heads.length) return
  heads.sort((a, b) => a.steps - b.steps)
  const up = heads[0]!.steps + heads.at(-1)!.steps < 0
  stack(heads, up)
  const label = heads.map(head => head.label).join(' ')
  const beats = Math.min(...heads.map(n => n.duration)) * bpm / 60
  const ink = inkBounds(heads, up && beats < .85)
  const halfLabel = label.length * 6
  return { heads, label, beats, up, ink, halfLabel, labelRow: 0, scale: 1, compact: false, offset: 0 }
}

export type Cluster = NonNullable<ReturnType<typeof cluster>>
type Column = { time: number, x: number } & Record<StaffId, Cluster | undefined>

function placeLabel(group: Cluster, x: number, ends: number[]) {
  const free = ends.findIndex(end => end + staffLabelGap <= x - group.halfLabel)
  group.labelRow = free < 0 ? ends.length : free
  ends[group.labelRow] = x + group.halfLabel
}

function fitPair(previous: Cluster, current: Cluster, gap: number) {
  if (gap < previous.ink.right + current.ink.left + staffGap && previous.up && previous.beats < .85) {
    previous.compact = true
    previous.ink = inkBounds(previous.heads, false)
  }
  const fit = Math.max(minimumNoteScale, gap / (previous.ink.right + current.ink.left + staffGap))
  previous.scale = Math.min(previous.scale, fit)
  current.scale = Math.min(current.scale, fit)
  // Move crowded ink by at most one head radius. Timing, labels and the other stave stay anchored.
  const need = previous.ink.right * previous.scale + current.ink.left * current.scale + staffGap
  const excess = Math.max(0, need - gap + previous.offset)
  if (!excess) return
  const room = Math.max(0, 7 + previous.offset)
  const shift = Math.min(room, excess / 2)
  previous.offset -= shift
  current.offset = Math.min(7, excess - shift)
}

function fitStaff(score: Column[], staff: StaffId) {
  const ends: number[] = []
  let previous: Cluster | undefined
  let lastX = 0
  for (const column of score) {
    const current = column[staff]
    if (!current) continue
    placeLabel(current, column.x, ends)
    if (previous) fitPair(previous, current, column.x - lastX)
    previous = current
    lastX = column.x
  }
}

export function engrave(chords: Chord[], bpm: number) {
  const score: Column[] = []
  for (const { time, targets, ghosts } of chords) {
    if (!targets.length && !ghosts.length) continue
    const notes = [...targets, ...ghosts].map(position)
    const left = cluster(notes.filter(n => n.staff === 'left'), bpm)
    const right = cluster(notes.filter(n => n.staff === 'right'), bpm)
    score.push({ time, x: scoreX(time), left, right })
  }
  fitStaff(score, 'left')
  fitStaff(score, 'right')
  return score
}
