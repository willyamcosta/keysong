import { beforeEach, expect, it, vi } from 'vitest'
import { Player } from '../src/music/player'
import type { Song } from '../src/music/midi'

const events = vi.hoisted(() => ({ start: vi.fn(), load: vi.fn(), countIn: vi.fn() }))
vi.mock('../src/audio', () => ({
  AudioEngine: class {
    load = events.load
    start = events.start
    countIn = events.countIn
    setVolume = vi.fn()
    stop = vi.fn()
    resume = vi.fn().mockResolvedValue(undefined)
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
