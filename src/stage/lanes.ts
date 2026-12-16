import { barGap, barGutter, staggeredBarWidth, barHeight, fallSeconds, minimumFallRate } from '../../config/practice.json'
import type { Chord, Target } from '../music/arrange'
import { boardSize, isNote, type BoundKey } from '../music/board'
import { lowerBound, type Session } from '../music/session'
import { positionAt } from './position'

export type Beat = { time: number, notes: Target[] }

function keyCenter(key: BoundKey) {
  return key.x + (key.w ?? 1) / 2
}

function middleOffset(notes: BoundKey[], start: number, end: number) {
  const group = notes.filter(key => laneX(key) >= start && laneX(key) <= end)
  const offsets = group.map(key => keyCenter(key) - laneX(key))
  return (Math.min(...offsets) + Math.max(...offsets)) / 2
}

export function laneGuides(keys: BoundKey[], columns = laneColumns(keys)) {
  const notes = keys.filter(isNote)
  const guides = new Map<number, number>()
  const { width } = boardSize(keys)
  for (let i = 0; i < columns.length;) {
    const start = columns[i]!.x
    const previous = columns[i - 1]?.x
    let end = start
    i++
    while (columns[i]?.x === end + 1) { i++; end++ }
    const midpoint = middleOffset(notes, start, end)
    const min = previous === undefined ? .5 - start : 1 - (start - previous) / 2
    const next = columns[i]?.x
    const max = next === undefined ? width - end - .5 : (next - end) / 2
    const shift = Math.max(min, Math.min(midpoint, max))
    for (let x = start; x <= end; x++) guides.set(x, x + shift)
  }
  return guides
}

export function barCenter(key: BoundKey, guide: number) {
  // Leave a gap even where bottom-row and top-row keys nearly share a center.
  const limit = (1 - staggeredBarWidth - barGutter) / 2
  return Math.min(guide + limit, Math.max(guide - limit, keyCenter(key)))
}

function laneX(key: BoundKey) {
  return key.lane ?? key.x
}

export function laneColumns(keys: BoundKey[]) {
  const starts = [...new Set(keys.filter(isNote).map(laneX))]
  return starts.sort((a, b) => a - b).map(x => {
    // Inactive keys above the note rows also obstruct a falling bar.
    const column = keys.filter(k => k.x < x + 1 && k.x + (k.w ?? 1) > x)
    return { x, y: Math.min(...column.map(k => k.y)) }
  })
}

export function groupLanes(chords: Chord[]) {
  const lanes = new Map<number, Beat[]>()
  for (const { targets, ghosts } of chords) {
    for (const note of [...targets, ...ghosts]) {
      const x = laneX(note.key)
      const lane = lanes.get(x) ?? []
      const last = lane.at(-1)
      if (last?.time === note.time) last.notes.push(note)
      else lane.push({ time: note.time, notes: [note] })
      lanes.set(x, lane)
    }
  }
  return lanes
}

export function layoutLane(beats: Beat[], laneHeight: number) {
  const rate = Math.max(minimumFallRate, laneHeight / fallSeconds)
  let x = (beats[0]?.time ?? 0) * rate
  const bars = beats.map(({ time, notes }, i) => {
    const interval = (beats[i + 1]?.time ?? Infinity) - time
    const duration = Math.min(interval, ...notes.map(note => note.duration))
    const height = Math.max(barHeight, duration * rate - barGap)
    const bar = { time, x, height, notes }
    x += Math.max(interval * rate, height + barGap)
    return bar
  })
  return { bars, rate, laneHeight }
}

export function placeBars(lane: ReturnType<typeof layoutLane>, session: Session) {
  const { bars, rate, laneHeight } = lane
  const first = lowerBound(bars, Math.max(session.time, session.next?.time ?? Infinity))
  const offset = positionAt(bars, session.time, rate)
  const visible = []
  for (let i = first; i < bars.length; i++) {
    const bar = bars[i]!
    const bottom = bar.x - offset
    if (bottom >= laneHeight) break
    const notes = bar.notes.filter(note => !session.played.has(note))
    if (notes.length) visible.push({ time: bar.time, bottom, height: bar.height, notes })
  }
  return visible
}
