import { lowerBound } from '../music/session'

type Point = { time: number, x: number }

function velocity(points: readonly Point[], i: number, baseRate: number) {
  const previous = points[i - 1]
  const next = points[i + 1]
  if (!previous || !next) return baseRate
  const point = points[i]!
  const incoming = (point.x - previous.x) / (point.time - previous.time)
  const outgoing = (next.x - point.x) / (next.time - point.time)
  // The harmonic mean limits the slope on both sides of a change in note density.
  return 2 * incoming * outgoing / (incoming + outgoing)
}

// Points are spaced at least baseRate apart per second. Interpolate with a
// common tangent at each beat so extra room for symbols never moves the clock.
export function positionAt(points: readonly Point[], time: number, baseRate: number) {
  const i = lowerBound(points, time)
  const a = points[i - 1]
  const b = points[i]
  if (!a && !b) return time * baseRate
  if (!a || !b) {
    const anchor = (a ?? b)!
    return anchor.x + (time - anchor.time) * baseRate
  }
  const span = b.time - a.time
  const t = (time - a.time) / span
  const start = velocity(points, i - 1, baseRate)
  const end = velocity(points, i, baseRate)
  const change = (b.x - a.x) * t * t * (3 - 2 * t)
  return a.x + change + span * t * (1 - t) * ((1 - t) * start - t * end)
}
