import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { defaults } from '../src/music/bindings'
import { isNote, type BoundKey } from '../src/music/board'
import { arrange } from '../src/music/arrange'
import { initialPreset } from '../src/music/presets'
import type { Player } from '../src/music/player'
import { Session } from '../src/music/session'
import { Stage } from '../src/stage/Stage'
import { laneColumns } from '../src/stage/lanes'

function stage(keys: BoundKey[], session = new Session([], 5, 'learn', () => {})) {
  const player = {
    keys, session, mode: 'learn', status: { state: 'ready' },
    held: new Map(), lift: [], holdRemaining: () => 0
  } as unknown as Player
  return renderToStaticMarkup(createElement(Stage, { player, view: 'falling', open: () => {} }))
}

const switchKey = defaults[0]!

it('shows the chord cue in the same left-to-right order as the keys even when MIDI notes arrive reversed', () => {
  const keys = initialPreset.keys
  const notes = ['Slash', 'KeyJ'].map(code => {
    const { pitch } = keys.filter(isNote).find(key => key.code === code)!
    return { pitch, time: 0, duration: 1, velocity: .8, track: 0 }
  })
  const { chords } = arrange(notes, ['right'], 'right', keys)
  const markup = stage(keys, new Session(chords, 5, 'learn', () => {}))
  expect([...markup.matchAll(/<kbd[^>]*>(.*?)<\/kbd>/g)].map(match => match[1])).toEqual(['J', '/'])
  expect(chords[0]!.targets.map(t => t.key.code)).toEqual(['Slash', 'KeyJ'])
})

it('renders the current board including non-playing wide and tall keys', () => {
  const keys = [
    { ...switchKey, slot: 0, x: 0, y: 0, w: 2, pitch: null, label: 'Shift', code: 'ShiftLeft' },
    { ...switchKey, slot: 1, x: .25, y: 1, lane: 0 },
    { ...switchKey, slot: 2, x: 2, y: 0, h: 2, pitch: null, label: '+', code: 'NumpadAdd' }
  ]
  const markup = stage(keys)
  expect(markup).toContain('viewBox="0 0 3 2"')
  expect(markup).toContain('>Shift<')
  expect(markup).toContain('>+<')
  expect(markup.match(/class="cap [^"]*" data-code=/g)).toHaveLength(1)
  expect(markup.match(/class="lane"/g)).toHaveLength(1)
  const offset = Number(markup.match(/class="lane" style="left:([.\d]+)%/)?.[1])
  expect(offset).toBeCloseTo(.25 / 3 * 100)
  expect(laneColumns(keys)).toEqual([{ x: 0, y: 0 }])
})

it('follows the active layer exit and keeps unused split thumbs blank', () => {
  const keys = defaults.map(key => key.thumb && key.hand === 'left' ? { ...key, exit: true, exitLayer: 1 } : key)
  const markup = stage(keys)
  expect(markup).toContain('return to layer 1')
  expect(markup.match(/class="cap blank"/g)).toHaveLength(2)
})

it('offers playback instructions in Listen even when real time is selected', () => {
  const chord = { time: 0, targets: [], ghosts: [], backing: [] }
  const session = new Session([chord], 5, 'timed', () => {})
  const player = {
    keys: defaults, mode: 'timed', listening: true, session, status: { state: 'ready' },
    held: new Map(), lift: [], holdRemaining: () => 0
  } as unknown as Player
  const render = () => renderToStaticMarkup(createElement(Stage, { player, view: 'falling', open: () => {} }))
  expect(render()).toContain('Press play to listen')
  session.start()
  expect(render()).toContain('Listening')
  session.tick(5)
  expect(render()).toContain('Song complete')
})
