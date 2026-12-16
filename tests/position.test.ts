import { expect, it } from 'vitest'
import { positionAt } from '../src/stage/position'

const points = [{ time: 1, x: 10 }, { time: 1.05, x: 90 }, { time: 2, x: 185 }]

it('tracks elapsed time at the base rate outside the spaced passage', () => {
  expect(positionAt(points, .9, 100)).toBeCloseTo(0)
  expect(positionAt(points, 2.2, 100)).toBeCloseTo(205)
  expect(positionAt([], .5, 100)).toBe(50)
})

it('passes through each onset without reversing, overshooting or changing speed abruptly', () => {
  let previous = -Infinity
  for (let ms = 900; ms < 2150; ms++) {
    const x = positionAt(points, ms / 1000, 100)
    expect(x).toBeGreaterThan(previous)
    previous = x
  }
  for (const { time, x } of points) {
    expect(positionAt(points, time, 100)).toBeCloseTo(x)
    const dt = 1e-7
    const before = (x - positionAt(points, time - dt, 100)) / dt
    const after = (positionAt(points, time + dt, 100) - x) / dt
    expect(before).toBeCloseTo(after, 1)
  }
})
