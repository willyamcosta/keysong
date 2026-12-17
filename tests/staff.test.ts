import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { arrange } from '../src/music/arrange'
import { defaults } from '../src/music/bindings'
import { moveNote } from '../src/music/remap'
import { Session } from '../src/music/session'
import { engrave, scoreX } from '../src/stage/score'
import { Staff } from '../src/stage/Staff'

function prepare(phrase: number[][], interval = .172) {
  const tones = phrase.flatMap((pitches, i) => pitches.map(pitch => ({
    time: i * interval, pitch, duration: .12, velocity: .8, track: 0
  })))
  const { chords } = arrange(tones, ['split'], 'right', defaults)
  return engrave(chords, 87)
}

it('leaves room for flags, sharps and simultaneous backing key labels', () => {
  const score = prepare([[62, 47, 52, 55], [61, 48, 51, 54], [66, 50, 53, 56]])
  for (const hand of ['right', 'left'] as const) {
    for (const [i, column] of score.slice(1).entries()) {
      const previous = score[i]!
      expect(column.x - column[hand]!.before).toBeGreaterThan(previous.x + previous[hand]!.after)
    }
  }
  expect(score.map(c => c.right!.label)).toEqual(['Y', 'H', ','])
})

it('keeps a common playhead for both hands without jumping or changing velocity at note boundaries', () => {
  const score = prepare([[62, 48], [61], [66, 48], [], [], [64, 49]], .09)
  for (const { x, time } of score) {
    expect(scoreX(time)).toBeCloseTo(x)
    const dt = .000001
    const approaching = (x - scoreX(time - dt)) / dt
    const departing = (scoreX(time + dt) - x) / dt
    expect(departing).toBeGreaterThan(0)
    expect(departing).toBeCloseTo(approaching, 1)
  }
})

it('uses equal distances for equal time through rests, fast notes and wide chords', () => {
  const score = prepare([[62], [], [], [], [], [61, 47], [65, 66, 70], [61, 48], [], [], [64]], .05)
  const step = .01
  const distance = scoreX(-.1 + step) - scoreX(-.1)
  for (let frame = 0; frame < 65; frame++) {
    const time = frame * step
    expect(scoreX(time + step) - scoreX(time)).toBeCloseTo(distance, 8)
  }
  for (const { x, time } of score) expect(x).toBeCloseTo(time * distance / step)
})

it('stacks seconds on a shared stem and separates nearby accidentals', () => {
  const score = prepare([[65, 66, 70]])
  const heads = score[0]!.right!.heads
  expect(new Set(heads.map(head => head.shift)).size).toBeGreaterThan(1)
  const marks = heads.filter(head => head.accidental)
  expect(marks.length).toBe(2)
  expect(marks[0]!.markX).not.toBe(marks[1]!.markX)
})

it('ignores hidden accompaniment events when spacing the visible part', () => {
  const score = prepare([[60], [45], [63]], .03)
  expect(scoreX(0)).toBe(0)
  expect(score.length).toBe(2)
})

it('preserves the last label edge when the other hand plays between two wide chords', () => {
  const score = prepare([[45, 48, 51, 54, 57], [62], [45, 48, 51, 54, 57]], .06)
  const first = score[0]!
  const last = score[2]!
  expect(last.x - last.left!.before).toBeGreaterThan(first.x + first.left!.after)
  expect(score[1]!.x).toBeGreaterThan(first.x)
  expect(score[1]!.x).toBeLessThan(last.x)
})

function crossedChord() {
  const low = defaults.find(k => k.pitch === 45)!
  const high = defaults.find(k => k.pitch === 74)!
  const board = moveNote(defaults, low.slot, high.slot)
  const notes = [45, 48, 74].map(pitch => ({ time: 0, pitch, duration: .3, velocity: .8, track: 0 }))
  return arrange(notes, ['split'], 'right', board).chords
}

it('keeps pitches on their original staves when their physical keys cross hands', () => {
  const column = engrave(crossedChord(), 90)[0]!
  expect(column.left!.label).toBe('P X')
  expect(column.right!.label).toBe('Z')
  expect(column.left!.heads[0]!.y).toBe(prepare([[45]])[0]!.left!.heads[0]!.y)
  expect(column.right!.heads[0]!.y).toBe(prepare([[74]])[0]!.right!.heads[0]!.y)
})

it('shows played and accompanying keys in their own colors within a mixed staff', () => {
  const session = new Session(crossedChord(), 5, 'learn', () => {})
  const markup = renderToStaticMarkup(createElement(Staff, { session, bpm: 90 }))
  expect(markup).toMatch(/<tspan [^>]*class="right"[^>]*>P<\/tspan>/)
  expect(markup).toMatch(/<tspan [^>]*class="left ghost"[^>]*>X<\/tspan>/)
  expect(markup).toMatch(/<tspan [^>]*class="left ghost"[^>]*>Z<\/tspan>/)
})
