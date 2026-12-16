import { barGap, barHeight, fallSeconds, minimumFallRate } from '../../config/practice.json'
import type { Chord, Target } from '../music/arrange'
import { lowerBound, type Session } from '../music/session'
import { positionAt } from './position'

export type Beat = { time: number, notes: Target[] }

export function groupLanes(chords: Chord[]) {
  const lanes = new Map<number, Beat[]>()
  for (const { targets, ghosts } of chords) {
    for (const note of [...targets, ...ghosts]) {
      const lane = lanes.get(note.key.x) ?? []
      const last = lane.at(-1)
      if (last?.time === note.time) last.notes.push(note)
      else lane.push({ time: note.time, notes: [note] })
      lanes.set(note.key.x, lane)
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
