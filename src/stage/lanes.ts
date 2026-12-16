import { barGap, barHeight, fallSeconds, minimumFallRate } from '../../config/practice.json'

type Interval = { time: number, duration: number }

export function placeBars(notes: Interval[], now: number, laneHeight: number) {
  const speed = Math.max(minimumFallRate, laneHeight / fallSeconds)
  let edge = 0
  return notes.map((note, i) => {
    const untilNext = (notes[i + 1]?.time ?? Infinity) - note.time
    const duration = Math.min(note.duration, untilNext)
    const bottom = Math.max(edge, (note.time - now) * speed)
    const height = Math.max(barHeight, duration * speed - barGap)
    edge = bottom + height + barGap
    return { bottom, height }
  })
}
