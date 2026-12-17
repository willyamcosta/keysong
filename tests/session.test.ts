import { it, expect, vi } from 'vitest'
import { Session, type Mode } from '../src/music/session'
import { arrange } from '../src/music/arrange'
import { defaults as board } from './split'
import { countIn } from '../config/practice.json'

const keys = board.map(k => ({ ...k, code: String(k.slot), label: String(k.slot) }))
function setup(mode: Mode, nextBeat = 1) {
  const sound = vi.fn()
  const notes = [45, 48, 60, 51].map((pitch, i) => ({
    pitch, velocity: .8, duration: .5, time: i === 3 ? nextBeat : 0, track: i === 2 ? 1 : 0
  }))
  const { chords } = arrange(notes, ['left', 'app'], 'both', keys)
  return { session: new Session(chords, 1.5, mode, sound), sound }
}

it('waits for every chord key, ignores wrong notes and then plays accompaniment once', () => {
  const { session, sound } = setup('learn')
  session.start()
  session.tick(10)
  session.press('wrong')
  session.press('10')
  session.tick(10)
  expect(session.time).toBe(0)
  expect(sound).not.toHaveBeenCalled()
  session.press('11')
  session.tick(10)
  expect(session.time).toBe(1)
  expect(sound).toHaveBeenCalledOnce()
  session.press('12')
  session.tick(.51)
  expect(session.finished).toBe(true)
})

it('advances a complete beat on each tap without a clock', () => {
  const { session, sound } = setup('tap')
  session.tap()
  session.tick(10)
  expect(sound).toHaveBeenCalledTimes(3)
  expect(session.index).toBe(1)
  session.tap()
  expect(session.finished).toBe(true)
})

it('counts down, schedules backing and scores in real seconds at half speed', () => {
  const { session, sound } = setup('timed')
  session.speed = .5
  session.start()
  session.tick(countIn - .05)
  session.press('10')
  expect(session.score.grade).toBe('Perfect')
  expect(sound.mock.calls[0]![1]).toBeCloseTo(.05)
  session.tick(.2)
  session.press('11')
  expect(session.score.grade).toBe('Late')
  session.tick(4)
  expect(session.score).toEqual({ grade: 'Missed', hits: 2, count: 3, points: 160 })
})

it('never runs a song in free play', () => {
  const { session, sound } = setup('free')
  session.start()
  session.tick(5)
  expect(session.time).toBe(0)
  expect(sound).not.toHaveBeenCalled()
})

it('rejects rushing ahead and waits for the next beat', () => {
  const { session } = setup('learn')
  session.press('10')
  session.press('11')
  expect(session.press('12')).toBeUndefined()
  expect(session.time).toBe(0)
  session.tick(1)
  expect(session.press('12')?.pitch).toBe(51)
  expect(session.next).toBeUndefined()
})

it('moves to the upcoming chord when between beats without skipping past it', () => {
  const { session } = setup('learn')
  session.seek(.25)
  session.move(1)
  expect(session.time).toBe(1)
})

it('highlights the next chord as soon as every note has been scored', () => {
  const { session } = setup('timed')
  session.start()
  session.tick(countIn)
  session.press('10')
  session.press('11')
  expect(session.remaining.map(t => t.pitch)).toEqual([51])
})

it('does not award a later note while the previous beat is still due in real time', () => {
  const { session } = setup('timed', .1)
  session.start()
  session.tick(countIn)
  expect(session.press('12')).toBeUndefined()
  expect(session.score.hits).toBe(0)
})

it('resumes from the paused position without crediting a note before its beat', () => {
  const { session } = setup('learn')
  session.seek(.25)
  expect(session.press('12')).toBeUndefined()
  expect(session.time).toBe(.25)
  expect(session.running).toBe(true)
  session.tick(.75)
  expect(session.press('12')?.pitch).toBe(51)
})

it('keeps the next playable keys visible through backing-only beats', () => {
  const { session, sound } = setup('learn')
  const lead = { time: .4, targets: [], ghosts: [], backing: session.next!.backing }
  session.chords.splice(1, 0, lead)
  session.press('10')
  session.press('11')
  expect(session.remaining.map(t => t.pitch)).toEqual([51])
  session.tick(.3)
  expect(session.press('12')).toBeUndefined()
  expect(session.correction).toBe('Too early')
  session.tick(.7)
  expect(session.correction).toBe('')
  expect(sound).toHaveBeenCalledTimes(2)
  expect(session.press('12')?.pitch).toBe(51)
})

it('does not accept an immediate repeat when the next beat is very close', () => {
  const { session } = setup('learn', .05)
  session.press('10')
  session.press('11')
  expect(session.press('12')).toBeUndefined()
  session.tick(.05)
  expect(session.press('12')?.pitch).toBe(51)
})

it('skips the backing interlude when moving to the next practice cue', () => {
  const { session } = setup('learn')
  session.chords.splice(1, 0, { time: .25, targets: [], backing: [], ghosts: [] })
  session.seek(.1)
  session.move(1)
  expect(session.time).toBe(1)
})

it('accepts an early strike without fast-forwarding the clock or the backing', () => {
  const { session, sound } = setup('learn')
  session.chords[1]!.backing.push({ ...session.next!.backing[0]!, time: 1 })
  session.press('10')
  session.press('11')
  session.tick(.93)
  expect(session.press('12')?.pitch).toBe(51)
  expect(session.time).toBeCloseTo(.93)
  expect(session.next).toBeUndefined()
  expect(sound.mock.calls.at(-1)![1]).toBeCloseTo(.07)
  session.tick(.03)
  expect(session.time).toBeCloseTo(.96)
})

it('advances at the chosen speed across the early window of a chord', () => {
  const { session } = setup('learn')
  session.chords[1]!.targets.push({ ...session.next!.targets[0]!, time: 1 })
  session.speed = .5
  session.press('10')
  session.press('11')
  session.tick(1.94)
  session.press('10')
  expect(session.time).toBeCloseTo(.97)
  session.release('10')
  expect(session.remaining).toHaveLength(2)
  session.press('10')
  session.press('12')
  session.tick(.02)
  expect(session.time).toBeCloseTo(.98)
})

it('does not jump over an accompaniment-only intro when starting with the keyboard', () => {
  const { session } = setup('learn')
  session.chords[0]!.targets = []
  const intro = new Session(session.chords, 1.5, 'learn', vi.fn())
  expect(intro.press('12')).toBeUndefined()
  expect(intro.running).toBe(true)
  expect(intro.time).toBe(0)
  intro.tick(.25)
  expect(intro.time).toBe(.25)
})

it('restores the upcoming beat when pausing cancels early scheduled audio', () => {
  const { session } = setup('learn')
  session.press('10')
  session.press('11')
  session.tick(.95)
  session.press('12')
  session.pause()
  expect(session.remaining.map(note => note.pitch)).toEqual([51])
  expect(session.time).toBeCloseTo(.95)
})
