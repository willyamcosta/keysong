import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import type { Smplr, SmplrPreset } from 'smplr'
import { AudioEngine, type AudioStatus, type Instrument } from '../src/audio'
import { crossfadeTail } from '../src/audio/sustain'
import * as instruments from '../src/audio/instruments'

function recordings(preset: SmplrPreset) {
  const samples = preset.groups.flatMap(group => group.regions.map(r => r.sample))
  return [...new Set(samples)].map(name => `public${preset.samples.baseUrl}/${name}.ogg`)
}

it('ships Ogg recordings for every local velocity layer and percussion sample', () => {
  const grand = instruments.grandPreset()
  const kit = instruments.drumPreset()
  for (const file of [...recordings(grand), ...recordings(kit)]) {
    expect(readFileSync(file).toString('ascii', 0, 4), file).toBe('OggS')
  }
  expect(kit.groups[0]!.regions.find(r => r.key === 36)?.sample).toBe('kick')
  expect(kit.groups[0]!.regions.find(r => r.key === 38)?.sample).toMatch(/snare/)
})

it('uses General MIDI program order even though the library lists instruments alphabetically', () => {
  expect(instruments.programName(0)).toBe('Acoustic grand piano')
  expect(instruments.programName(40)).toBe('Violin')
  expect(instruments.programName(73)).toBe('Flute')
})

const clock = { currentTime: 2, state: 'running', createGain: () => ({ connect: vi.fn().mockReturnThis() }) }

function setup(failure?: Instrument) {
  vi.stubGlobal('AudioContext', class { constructor() { Object.assign(this, clock) } })
  vi.stubGlobal('DynamicsCompressorNode', class {})
  const events: AudioStatus[] = []
  const release = vi.fn()
  const start = vi.fn((_event: { stopId: number, time: number, note: number }) => release)
  const stop = vi.fn()
  vi.spyOn(instruments, 'openInstrument').mockImplementation((_context, _output, key) => {
    if (key === failure) throw new Error('Offline')
    const player = { start, stop: () => stop(key), ready: Promise.resolve(), loadProgress: { loaded: 1 } }
    return player as unknown as Smplr
  })
  const engine = new AudioEngine(status => events.push(status))
  return { engine, events, start, release, stop }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('preserves a same-tick tap while releasing repeated notes independently', async () => {
  const { engine, release, start } = setup()
  await engine.resume()
  engine.start(60)()
  engine.start(60, 'piano', .8, .5, 2)
  expect(release.mock.calls[0]?.at(0)).toBeGreaterThan(clock.currentTime)
  expect(start).toHaveBeenNthCalledWith(2, expect.objectContaining({ time: 2.5, duration: 2 }))
  const [live, scheduled] = start.mock.calls
  expect(live?.[0].stopId).not.toBe(scheduled?.[0].stopId)
})

it('keeps playing on piano and reports an offline soundfont', async () => {
  const { engine, events, start } = setup(40)
  await engine.load([40])
  engine.start(62, 40)
  expect(events.at(-1)?.state).toBe('warning')
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ note: 62 }))
})

it('counts in with evenly spaced stick taps before the start and cancels on pause', async () => {
  const { engine, start, stop } = setup()
  await engine.load(['piano'])
  engine.countIn(1.5)
  const taps = start.mock.calls.map(([event]) => event)
  expect(taps.map(tap => tap.time)).toEqual([2, 2.5, 3])
  expect(taps.every(tap => tap.note === 37)).toBe(true)
  engine.stop()
  expect(stop).toHaveBeenCalledWith('click')
})

it('does not count in after pausing while the sample loads', async () => {
  const { engine, start } = setup()
  engine.countIn(2)
  engine.stop()
  await engine.load(['piano'])
  expect(start).not.toHaveBeenCalled()
})

it('keeps the attack intact and wraps to adjacent samples without mutating the recording', () => {
  const source = Float32Array.from([1, -.8, .2, .3, -.4, .5, -.2, .1, -.2, -.1])
  const original = source.slice()
  const held = new Float32Array(9)
  crossfadeTail(source, held, 5)
  expect(held.slice(0, 6)).toEqual(original.slice(0, 6))
  expect(held.at(-1)).toEqual(original[4])
  expect(source).toEqual(original)
})

it('sustains live piano notes separately from the accompaniment and lets players opt out', async () => {
  const { engine } = setup()
  await engine.resume()
  const calls = vi.mocked(instruments.openInstrument).mock
  const bank = (name: string) => calls.results[calls.calls.findIndex(args => args[2] === name)]?.value
  const natural = bank('piano')
  const held = bank('held')
  expect(held).toBeDefined()
  held.start = vi.fn()
  engine.start(64)
  engine.start(64, 'piano', .8, 0, 1.5)
  expect(held.start).toHaveBeenCalledOnce()
  expect(natural.start).toHaveBeenCalledOnce()
  engine.sustain = false
  engine.start(64)
  expect(natural.start).toHaveBeenCalledTimes(2)
})
