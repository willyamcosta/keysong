import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Song } from '../src/music/midi'
import { Player } from '../src/music/player'
import { openPractice, restorePractice, restoreVolume, watchPractice } from '../src/music/practiceState'
import { restorePart, wasFreePlay } from '../src/music/library'

vi.mock('idb-keyval', () => ({ createStore: () => 'music' }))
vi.mock('../src/audio', () => ({
  AudioEngine: class {
    sustain = true
    load = vi.fn()
    setVolume = vi.fn()
    stop = vi.fn()
    start = vi.fn()
  }
}))

const song: Song = {
  id: 'one', title: 'One', composer: '', bpm: 120, duration: 30,
  parts: [{ name: 'Piano', program: 0, role: 'split', drums: false }],
  notes: [45, 48, 51].map((pitch, i) => ({ pitch, track: 0, time: i === 2 ? 2 : 1, velocity: .7, duration: .4 }))
}
const saved = new Map<string, string>()
const write = vi.fn((key: string, value: string) => { saved.set(key, value) })

beforeEach(() => {
  saved.clear()
  write.mockClear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: write })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('cancelAnimationFrame', () => {})
})

afterEach(() => { vi.unstubAllGlobals() })

it('resumes the last song paused at the latest position with all practice and sound controls', () => {
  const player = new Player(song)
  const stop = watchPractice(player, 'staff')
  player.configure({ mode: 'tap', hands: 'listen', voice: 11, roles: ['left'], programs: [42] })
  player.setSpeed(.75)
  player.setVolume(.23)
  player.toggleSustain()
  player.seek(7.32)
  window.dispatchEvent(new Event('pagehide'))
  stop()
  const fresh = new Player(song, restorePart())
  expect(restorePractice(fresh)).toBe('staff')
  expect(fresh).toMatchObject({
    mode: 'tap', hands: 'listen', voice: 11, roles: ['left'], programs: [42], sustain: false,
    volume: .23, session: { time: 7.32, speed: .75, running: false }
  })
})

it('refreshes a partially scored chord without granting extra hits or losses', () => {
  const player = new Player(song)
  player.configure({ mode: 'timed' })
  player.seek(.9)
  player.session.start()
  player.session.tick(.12)
  const first = player.session.remaining[0]!.key.code
  player.session.press(first)
  watchPractice(player, 'keyboard')()
  const next = new Player(song)
  expect(restorePractice(next)).toBe('keyboard')
  expect(next.session.score).toEqual(player.session.score)
  expect(next.session.remaining.map(n => n.key.code)).toEqual(player.session.remaining.map(n => n.key.code))
  next.session.start()
  next.session.tick(.2)
  expect(next.session.score).toMatchObject({ hits: 1, count: 2, points: 100 })
})

it('remembers free play, mute and the last audible volume across refreshes', () => {
  expect(wasFreePlay()).toBe(false)
  const player = new Player()
  const stop = watchPractice(player, 'falling')
  player.setVolume(.14)
  player.setVolume(0)
  stop()
  expect(wasFreePlay()).toBe(true)
  const next = new Player()
  restorePractice(next)
  expect(next.volume).toBe(0)
  expect(restoreVolume()).toBe(.14)
})

it('preserves the position and track mix separately for each selection', () => {
  const player = new Player(song)
  player.configure({ roles: ['right'], programs: [124], voice: 'midi' })
  player.seek(12)
  openPractice(player, { ...song, id: 'two' }, 'left')
  expect(player.session.time).toBe(0)
  expect(player.roles).toEqual(['split'])
  player.seek(20)
  openPractice(player, song, 'right')
  expect(player).toMatchObject({ roles: ['right'], programs: [124], hands: 'right', session: { time: 12 } })
  openPractice(player, { ...song, id: 'two' }, 'both')
  expect(player.session.time).toBe(20)
})

it('flushes the exact playing position on page hide without writing every frame', () => {
  const player = new Player(song, 'listen')
  const stop = watchPractice(player, 'staff')
  player.session.start()
  for (let i = 0; i < 300; i++) {
    player.session.tick(.01)
    player.setVolume(player.volume)
  }
  window.dispatchEvent(new Event('pagehide'))
  const next = new Player(song, restorePart())
  restorePractice(next)
  expect(next.session.time).toBe(player.session.time)
  expect(write.mock.calls.length).toBeLessThan(15)
  stop()
  write.mockClear()
  window.dispatchEvent(new Event('pagehide'))
  expect(write).not.toHaveBeenCalled()
})

it('keeps the defaults for corrupt, incompatible and unavailable storage', () => {
  saved.set('keysong.practice', JSON.stringify({ volume: -1, speed: -1, mode: 'broken', voice: 444, view: {} }))
  saved.set('keysong.progress.one', JSON.stringify({ time: '5', roles: ['missing'], programs: ['invalid'] }))
  const player = new Player(song)
  expect(restorePractice(player)).toBe('falling')
  expect(player).toMatchObject({ voice: 'piano', mode: 'learn', roles: ['split'], programs: [0], session: { time: 0 } })
  saved.set('keysong.practice', '{')
  vi.stubGlobal('localStorage', undefined)
  expect(restorePractice(player)).toBe('falling')
  expect(() => watchPractice(player, 'staff')()).not.toThrow()
})

it('resumes Learn after the completed chord even before the next animation frame', () => {
  const player = new Player(song)
  player.seek(1)
  const keys = player.session.remaining.map(t => t.key.code)
  for (const code of keys) player.session.press(code)
  expect(player.session.cue?.time).toBe(2)
  watchPractice(player, 'falling')()
  const fresh = new Player(song)
  restorePractice(fresh)
  expect(fresh.session).toMatchObject({ time: 1, running: false })
  expect(fresh.session.cue?.time).toBe(2)
})

it('does not carry held keys through refresh in Learn or skip a partially played chord', () => {
  const player = new Player(song)
  player.seek(1)
  const keys = player.session.remaining.map(t => t.key.code)
  player.session.press(keys[0]!)
  watchPractice(player, 'falling')()
  const fresh = new Player(song)
  restorePractice(fresh)
  expect(fresh.session.remaining.map(t => t.key.code)).toEqual(keys)
  expect(fresh.held.size).toBe(0)
})

it('continues with the next group after a tap and stays complete after the last tap', () => {
  const player = new Player(song)
  player.configure({ mode: 'tap' })
  player.session.tap()
  watchPractice(player, 'staff')()
  const fresh = new Player(song)
  restorePractice(fresh)
  expect(fresh.session).toMatchObject({ mode: 'tap', time: 2, running: false })
  fresh.session.tap()
  expect(fresh.session.finished).toBe(true)
  watchPractice(fresh, 'staff')()
  const done = new Player(song)
  restorePractice(done)
  expect(done.session.finished).toBe(true)
})

it('reports a failed position save even if preferences fit, then clears the warning on recovery', async () => {
  const player = new Player(song)
  const report = vi.fn()
  const stop = watchPractice(player, 'falling', report)
  const progress = 'keysong.progress.one'
  write.mockImplementationOnce(() => { throw new DOMException('Quota exceeded', 'QuotaExceededError') })
  player.seek(2)
  await Promise.resolve()
  expect(report).toHaveBeenLastCalledWith(false)
  expect(JSON.parse(saved.get(progress)!).time).toBe(0)
  player.seek(3)
  await Promise.resolve()
  expect(report).toHaveBeenLastCalledWith(true)
  expect(JSON.parse(saved.get(progress)!).time).toBe(3)
  stop()
})

it('reports when only the song selection cannot be saved', () => {
  write.mockImplementationOnce(() => { throw new DOMException('Quota exceeded', 'QuotaExceededError') })
  const report = vi.fn()
  const stop = watchPractice(new Player(song), 'staff', report)
  expect(report).toHaveBeenLastCalledWith(false)
  stop()
})
