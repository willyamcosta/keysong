import { presetFor } from '../src/music/presets'
import { moveNote } from '../src/music/remap'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Keyboard } from '../src/stage/Keyboard'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Player } from '../src/music/player'
import type { Song } from '../src/music/midi'

const events = vi.hoisted(() => ({ resume: vi.fn().mockResolvedValue(undefined), start: vi.fn(() => vi.fn()), load: vi.fn(), countIn: vi.fn() }))
vi.mock('../src/audio', () => ({
  AudioEngine: class {
    load = events.load
    start = events.start
    countIn = events.countIn
    setVolume = vi.fn()
    stop = vi.fn()
    resume = events.resume
  }
}))

const song: Song = {
  id: 'example', title: 'Example', composer: '', bpm: 120, duration: 3,
  parts: [
    { name: 'piano', program: 0, role: 'split', drums: false },
    { name: 'beat', program: 0, role: 'app', drums: true }
  ],
  notes: [
    { time: 0, duration: .2, pitch: 60, track: 0, velocity: .8 },
    { time: 0, duration: .2, pitch: 36, track: 1, velocity: .8 }
  ]
}

afterEach(() => { vi.unstubAllGlobals() })

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('requestAnimationFrame', () => 1)
  vi.stubGlobal('cancelAnimationFrame', () => {})
})

it('keeps percussion unpitched and remembers the chosen hand across songs', () => {
  const player = new Player(song)
  player.configure({ hands: 'left' })
  player.select(song)
  expect(player.hands).toBe('left')
  player.play()
  player.session.tick(.1)
  expect(events.start).toHaveBeenCalledWith(36, 'drums', .8, 0, .2)
})

it('starts a real-time count-in by keyboard and does not score the start gesture', () => {
  const player = new Player(song)
  player.configure({ mode: 'timed' })
  player.down(player.keys.find(k => k.pitch === 60)!)
  expect(player.session.running).toBe(true)
  expect(events.countIn).toHaveBeenCalledOnce()
  expect(player.session.score.count).toBe(0)
  expect(events.start).not.toHaveBeenCalled()
})

it('flags a hand with no playable notes so the player can reassign tracks', () => {
  const player = new Player(song)
  player.configure({ hands: 'left' })
  expect(player.missingPart).toBe(true)
  player.configure({ roles: ['left', 'app'] })
  expect(player.missingPart).toBe(false)
  player.configure({ hands: 'listen' })
  expect(player.missingPart).toBe(false)
})

it('keeps out-of-sequence playing silent and does not start accompaniment', async () => {
  const player = new Player(song)
  const wrong = player.keys.find(k => k.pitch === 61)!
  player.down(wrong)
  await Promise.resolve()
  expect(events.start).not.toHaveBeenCalled()
  expect(player.session.running).toBe(false)
  expect(player.session.index).toBe(0)
  player.up(wrong.code)
  player.down(player.keys.find(k => k.pitch === 60)!)
  await Promise.resolve()
  expect(events.start).toHaveBeenCalledTimes(2)
  expect(player.session.index).toBe(1)
})

it('requires an overlapping chord even if the individual keys were all tapped', () => {
  const player = new Player({ ...song, notes: [
    { ...song.notes[0]!, pitch: 60 }, { ...song.notes[0]!, pitch: 67 }
  ] })
  const a = player.keys.find(k => k.pitch === 60)!
  const b = player.keys.find(k => k.pitch === 67)!
  player.down(a)
  player.up(a.code)
  player.down(b)
  expect(player.session.index).toBe(0)
  expect(player.session.remaining.map(t => t.pitch)).toEqual([60])
  player.down(a)
  expect(player.session.index).toBe(1)
})

it('lets the same unrelated key sound freely in free play', async () => {
  const player = new Player(song)
  player.configure({ mode: 'free' })
  player.down(player.keys.find(k => k.pitch === 63)!)
  await Promise.resolve()
  expect(events.start).toHaveBeenCalledWith(63, 'piano')
})

function melody(pitches: number[]) {
  const notes = pitches.map((pitch, time) => ({ ...song.notes[0]!, pitch, time }))
  const player = new Player({ ...song, notes })
  const keys = pitches.map(pitch => player.keys.find(k => k.pitch === pitch)!)
  return { player, first: keys[0]!, second: keys[1]! }
}

it('requires a new attack for a repeated note and releases its voice once', async () => {
  const { player, first } = melody([60, 60])
  player.down(first)
  await Promise.resolve()
  player.session.tick(2)
  player.down(first)
  expect(player.session.index).toBe(1)
  expect(events.start).toHaveBeenCalledOnce()
  player.up(first.code)
  player.up(first.code)
  expect(events.start.mock.results[0]!.value).toHaveBeenCalledOnce()
  player.down(first)
  expect(player.session.index).toBe(2)
})

it('cannot finish a chord by holding random keys and rolling over the keyboard', () => {
  const { player, first } = melody([60])
  const wrong = player.keys.find(k => k.pitch === 69)!
  player.down(wrong)
  player.down(first)
  expect(player.session.index).toBe(0)
  player.up(wrong.code)
  player.up(first.code)
  player.down(first)
  expect(player.session.index).toBe(1)
})

it('requires lifting the previous note before playing another with the same finger', () => {
  const { player, first, second } = melody([60, 63])
  player.down(first)
  player.session.tick(1)
  player.down(second)
  expect(player.session.index).toBe(1)
  player.up(first.code)
  player.up(second.code)
  player.down(second)
  expect(player.session.index).toBe(2)
})

it('still allows legato across different fingers', () => {
  const { player, first, second } = melody([60, 67])
  player.down(first)
  player.session.tick(1)
  player.down(second)
  expect(player.session.index).toBe(2)
})

it('keeps a physically held note sounding across focus changes and pointer release', async () => {
  const { player, first } = melody([60])
  player.configure({ mode: 'free' })
  player.down(first)
  await Promise.resolve()
  player.down(first, 5)
  player.up(first.code, 'button')
  player.up(first.code, 5)
  expect(player.held.has(first.code)).toBe(true)
  expect(events.start).toHaveBeenCalledOnce()
  player.up(first.code)
  expect(player.held.has(first.code)).toBe(false)
  expect(events.start.mock.results[0]!.value).toHaveBeenCalledOnce()
})

it('starts without a preselected piece and enters Learn when the first song is picked', () => {
  const player = new Player()
  expect(player.mode).toBe('free')
  expect(player.song.notes).toHaveLength(0)
  player.select(song)
  expect(player.mode).toBe('learn')
  expect(player.session.remaining).toHaveLength(1)
})

it('shows remaining note duration while a key is held without replaying the note', () => {
  const { player, first } = melody([60, 60])
  player.down(first)
  expect(player.holdRemaining(first.code)).toEqual(1)
  player.session.tick(.1)
  expect(player.holdRemaining(first.code)).toBeCloseTo(.5)
  player.session.tick(1)
  expect(player.holdRemaining(first.code)).toBe(0)
  expect(player.lift).toEqual([first])
  player.up(first.code)
  expect(player.lift).toEqual([])
})

it('uses the active layer code for the same pitch across song changes', () => {
  const player = new Player(song)
  const key = player.keys.find(k => k.pitch === 60)!
  expect(player.layer).toBeNull()
  const keys = player.keys.map(k => k === key ? { ...key, code: 'Digit7', label: '7' } : k)
  player.configure({ keys, layer: 3 }, true)
  player.select(song)
  expect(player.layer).toBe(3)
  expect(player.session.remaining[0]?.key).toMatchObject({ pitch: 60, code: 'Digit7', label: '7' })
})

it('judges keys between frames at input time without advancing the next frame twice', () => {
  let now = 500
  let frame!: FrameRequestCallback
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1 })
  const { player, first, second } = melody([60, 67])
  player.down(first)
  frame(now += 880)
  now += 60
  player.down(second)
  expect(player.session.time).toBeCloseTo(.94)
  expect(player.session.index).toBe(2)
  frame(now - 5)
  frame(now + 20)
  expect(player.session.time).toBeCloseTo(.96)
})

it('discards time spent waiting for a key even when no frames ran', () => {
  let now = 100
  let frame!: FrameRequestCallback
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1 })
  const { player, first, second } = melody([60, 67])
  player.down(first)
  frame(now += 1100)
  now += 5000
  player.down(second)
  expect(player.session.time).toBe(1)
  frame(now + 25)
  expect(player.session.time).toBeCloseTo(1.025)
})

it('distinguishes the next cue, a key to play now, and a physical hold', () => {
  const { player, first, second } = melody([60, 67])
  const markup = () => renderToStaticMarkup(createElement(Keyboard, { player }))
  const cap = (code: string) => markup().split('data-code="' + code + '"')[1]!.split('>')[0]!
  expect(cap(first.code)).toContain('Play now')
  expect(cap(first.code)).toContain('aria-pressed="false"')
  player.down(first)
  expect(cap(first.code)).toContain('Held')
  expect(cap(first.code)).toContain('aria-pressed="true"')
  expect(cap(second.code)).toContain('Upcoming')
  expect(cap(second.code)).toContain('aria-pressed="false"')
  player.up(first.code)
  expect(cap(first.code)).not.toContain('Held')
})

it('unlocks the backing audio when a key starts an intro without skipping to the melody', () => {
  const notes = [song.notes[1]!, { ...song.notes[0]!, time: 1 }]
  const player = new Player({ ...song, notes })
  player.down(player.keys.find(k => k.pitch === 60)!)
  expect(player.session.time).toBe(0)
  expect(events.resume).toHaveBeenCalledOnce()
  player.session.tick(.05)
  expect(events.start).toHaveBeenCalledWith(36, 'drums', .8, 0, .2)
  expect(player.session.remaining).toHaveLength(1)
})

it('keeps keyboard edits for this tab and uses them across song changes', () => {
  const player = new Player(song)
  const base = presetFor('full').keys
  const c = base.find(k => k.pitch === 60)!
  const key = base.find(k => k.code === 'Numpad1')!
  const keys = moveNote(base, c.slot, key.slot)
  player.seek(1)
  player.setKeyboard({ preset: 'full', keys, layer: null })
  expect(player.session.time).toBe(1)
  player.select(song)
  expect(player.session.remaining[0]?.key.code).toBe('Numpad1')
  player.setKeyboard({ preset: 'ferris', keys: presetFor('ferris').keys, layer: null })
  expect(player.keyboardFor('full')?.keys).toEqual(keys)
  expect(player.keyboardFor('60')).toBeUndefined()
})

it('starts with a standard notebook keyboard on first launch', () => {
  const player = new Player()
  expect(player.preset).toBe('notebook')
  expect(player.keyboardName).toBe('Notebook')
  expect(player.keys.some(k => k.code === 'ArrowRight')).toBe(true)
})

it('switches between copies without replacing their original preset', () => {
  const player = new Player(song)
  const { keys } = player
  const profile = { id: 'user:studio' as const, name: 'Studio' }
  const originalId = player.activeLayout
  const original = { preset: player.preset, keys, layer: null }
  const copy = { ...original, profile, keys: moveNote(keys, keys.find(k => k.code === 'KeyQ')!.slot,
    keys.find(k => k.code === 'Digit1')!.slot) }
  player.setKeyboard(original)
  player.setKeyboard(copy)
  expect(player.keyboardName).toBe('Studio')
  expect(player.keyboardFor(originalId)).toEqual(original)
  expect(player.keyboardFor(profile.id)).toEqual(copy)
  player.setKeyboard(original, profile.id)
  expect(player.keyboardFor(profile.id)).toBeUndefined()
  expect(player.keyboardName).toBe('Notebook')
})

it('loads the selected instrument in Free play without a song or playable tracks', async () => {
  for (const player of [new Player(), new Player(song)]) {
    const roles = player.song.parts.map(() => 'mute' as const)
    player.configure({ mode: 'free', voice: 11, roles })
    expect(events.load).toHaveBeenLastCalledWith([11])
    player.down(player.keys.find(k => k.pitch === 60)!)
    await Promise.resolve()
    expect(events.start).toHaveBeenLastCalledWith(60, 11)
  }
})

it('uses the split track program for either hand in Free play with track sounds', async () => {
  const player = new Player(song)
  player.configure({ mode: 'free', voice: 'midi', programs: [11, 'drums'] })
  for (const pitch of [45, 60]) {
    player.down(player.keys.find(k => k.pitch === pitch)!)
    await Promise.resolve()
    expect(events.start).toHaveBeenLastCalledWith(pitch, 11)
  }
})

it('keeps the real-time score and next beat when changing instruments or reselecting the current hand', () => {
  const { player, first } = melody([60, 63])
  player.configure({ mode: 'timed' })
  player.session.start(0)
  player.session.press(first.code)
  expect(player.session.index).toBe(1)
  player.configure({ voice: 11 }, true)
  player.configure({ voice: 'midi', programs: [24, 'drums'] }, true)
  player.configure({ hands: player.hands }, true)
  expect(player.session.score).toMatchObject({ count: 1, hits: 1, points: 100 })
  expect(player.session.index).toBe(1)
  expect(events.load).toHaveBeenLastCalledWith([24, 'drums'])
  player.configure({ hands: 'left' }, true)
  expect(player.session.score.count).toBe(0)
})

it('tracks unsaved keyboard edits until a write succeeds', () => {
  const player = new Player()
  const layout = player.keyboardFor(player.activeLayout)!
  player.setKeyboard(layout, undefined, false)
  expect(player.layoutSaved).toBe(false)
  player.setKeyboard(layout)
  expect(player.layoutSaved).toBe(true)
})

it('plays all parts immediately in Listen without grading incidental keys', () => {
  const player = new Player(song, 'listen')
  player.configure({ mode: 'timed' })
  player.play()
  expect(events.countIn).not.toHaveBeenCalled()
  player.session.tick(.1)
  expect(events.start).toHaveBeenCalledTimes(2)
  player.down(player.keys.find(k => k.pitch === 60)!)
  expect(player.session.score.count).toBe(0)
  expect(player.held.size).toBe(0)
})

it('reports the keyboard and its active layer separately even when names contain separators', () => {
  const player = new Player()
  const profile = { id: 'user:split' as const, name: 'Studio · 18' }
  const layout = { preset: player.preset, keys: player.keys, profile }
  player.setKeyboard({ ...layout, layer: 3 })
  expect(player.keyboardName).toBe('Studio · 18')
  expect(player.layerName).toBe('Layer 3')
  player.setKeyboard({ ...layout, layer: 'local:test', title: 'Practice' })
  expect(player.layerName).toBe('Practice')
  player.setKeyboard({ ...layout, layer: null })
  expect(player.layerName).toBeUndefined()
})
