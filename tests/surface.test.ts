import { expect, it } from 'vitest'
import { isNote, boardSize } from '../src/music/board'
import { presets, presetFor } from '../src/music/presets'
import { moveNote } from '../src/music/remap'
import { boardFrame } from '../src/stage/surface'

it('fits every stock keyboard on a small screen without changing the playable positions', () => {
  for (const { keys } of presets) {
    const full = boardFrame(keys, false)
    expect(full.keys).toBe(keys)
    expect(full).toMatchObject(boardSize(keys))
    const compact = boardFrame(keys, true)
    expect(compact.keys.filter(isNote)).toEqual(keys.filter(isNote))
    expect(compact.keys.filter(key => key.thumb)).toEqual(keys.filter(key => key.thumb))
    expect(320 * .94 / compact.width).toBeGreaterThanOrEqual(24)
  }
})

it('frames a remapped keypad note and keeps its original lane and slot', () => {
  const { keys } = presetFor('full')
  const q = keys.find(key => key.code === 'KeyQ')!
  const n = keys.find(key => key.code === 'Numpad3')!
  const frame = boardFrame(moveNote(keys, q.slot, n.slot), true)
  expect(frame.keys.find(key => key.slot === n.slot)).toMatchObject({ pitch: q.pitch, lane: n.lane })
  expect(frame.x + frame.width).toBe(n.x + 1)
  expect(frame.y + frame.height).toBe(n.y + 1)
  expect(frame.keys.some(key => key.slot === q.slot)).toBe(false)
})
