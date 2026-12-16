import { expect, it } from 'vitest'
import { placeBars } from '../src/stage/lanes'
import { barHeight, barGap } from '../config/practice.json'

it('keeps rapid notes readable on a short lane without moving the landing note', () => {
  const notes = [0, .1, .2, .3].map(time => ({ time, duration: .1 }))
  const bars = placeBars(notes, .04, 130)
  expect(bars[0]?.bottom).toBe(0)
  for (const [i, bar] of bars.entries()) {
    expect(bar.height).toBeGreaterThanOrEqual(barHeight)
    if (i > 0) expect(bar.bottom).toBeGreaterThanOrEqual(bars[i-1]!.bottom + bars[i-1]!.height + barGap)
  }
})
