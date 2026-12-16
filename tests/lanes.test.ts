import { presets } from '../src/music/presets'
import { isNote, type NoteKey } from '../src/music/board'
import { barCenter, laneGuides } from '../src/stage/lanes'
import { expect, it } from 'vitest'
import { arrange } from '../src/music/arrange'
import { defaults } from '../src/music/bindings'
import { Session, type Mode } from '../src/music/session'
import { groupLanes, layoutLane, placeBars } from '../src/stage/lanes'
import { barHeight, barGap } from '../config/practice.json'

function passage(times: number[], mode: Mode = 'learn') {
  const notes = times.map(time => ({ time, duration: .12, pitch: 60, velocity: .8, track: 0 }))
  const { chords } = arrange(notes, ['right'], 'right', defaults)
  const session = new Session(chords, times.at(-1)! + 1, mode, () => {})
  const { key } = chords[0]!.targets[0]!
  const lane = layoutLane(groupLanes(chords).get(key.x)!, 130)
  return { session, bars: () => placeBars(lane, session), play: () => session.press(key.code) }
}

it('keeps the following bars in place when the landing note is played', () => {
  const { play, bars, session } = passage([0, .172, .344])
  const before = bars()
  play()
  expect(bars()).toEqual(before.slice(1))
  session.tick(.14)
  const early = bars()
  expect(early[0]!.bottom).toBeGreaterThan(0)
  play()
  expect(bars()).toEqual(early.slice(1))
})

it('keeps rapid notes readable on a short lane without moving the landing note', () => {
  const { session, play, bars } = passage([0, .1, .2, .3])
  session.start()
  session.tick(.04)
  for (const count of [4, 3, 2, 1]) {
    const visible = bars()
    expect(visible).toHaveLength(count)
    expect(visible[0]!.bottom).toBe(0)
    for (const [i, bar] of visible.entries()) {
      expect(bar.height).toBeGreaterThanOrEqual(barHeight)
      if (i > 0) expect(bar.bottom).toBeGreaterThanOrEqual(visible[i-1]!.bottom + visible[i-1]!.height + barGap)
    }
    play()
    session.tick(.11)
  }
})

it('lands the next bar on time while an overdue key can still be scored', () => {
  const { session, bars } = passage([0, .1, .2], 'timed')
  session.start(0)
  session.tick(.1)
  expect(session.next?.time).toBe(0)
  expect(bars()[0]).toMatchObject({ time: .1, bottom: 0 })
})

it('projects only the visible bars and keeps their positions stable across a seek', () => {
  const { session, bars, play } = passage([0, .1, .2, .3, .4, .5, .6])
  expect(bars().map(bar => bar.time)).toEqual([0, .1, .2, .3, .4])
  play()
  session.tick(.065)
  const before = bars()
  expect(before[0]!.bottom).toBeGreaterThan(0)
  expect(before[0]!.bottom).toBeLessThan(barHeight + barGap)
  session.seek(.065)
  expect(bars()).toEqual(before)
})

it('groups staggered rows by their configured lane while keeping separate physical keys', () => {
  const keys = defaults.map(key => {
    if (key.pitch === 60) return { ...key, x: 4.25, lane: 3.5 }
    if (key.pitch === 61) return { ...key, x: 3.75, lane: 3.5 }
    return key
  })
  const notes = [60, 61].map((pitch, time) => ({ time, duration: .2, pitch, velocity: .8, track: 0 }))
  const { chords } = arrange(notes, ['right'], 'right', keys)
  const lanes = groupLanes(chords)
  expect([...lanes.keys()]).toEqual([3.5])
  expect(lanes.get(3.5)?.map(beat => beat.notes[0]?.key.x)).toEqual([4.25, 3.75])
})

it('directs staggered bars to their own key without crossing an adjacent column', () => {
  for (const { keys } of presets) {
    const aligned = laneGuides(keys)
    const notes = keys.filter(isNote)
    const center = (key: NoteKey) => barCenter(key, aligned.get(key.lane ?? key.x)!)
    for (const key of notes) {
      expect(Math.abs(center(key) - key.x - .5)).toBeLessThanOrEqual(.25)
      if (key.lane === undefined) expect(center(key)).toBe(key.x + .5)
      for (const other of notes) {
        if ((other.lane ?? other.x) <= (key.lane ?? key.x)) continue
        expect(center(other) - center(key)).toBeGreaterThanOrEqual(.625)
      }
    }
  }
})
