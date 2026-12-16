import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import type { Smplr, SmplrPreset } from 'smplr'
import { AudioEngine, type AudioStatus, type Instrument } from '../src/audio'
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
  const start = vi.fn((_event: { stopId: number }) => release)
  vi.spyOn(instruments, 'openInstrument').mockImplementation((_context, _output, key) => {
    if (key === failure) throw new Error('Offline')
    const player = { start, ready: Promise.resolve(), loadProgress: { loaded: 1 } }
    return player as unknown as Smplr
  })
  const engine = new AudioEngine(status => events.push(status))
  return { engine, events, start, release }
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
