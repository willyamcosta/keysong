import { expect, it } from 'vitest'
import { defaults } from '../src/music/bindings'
import { boardSize, isNote, type BoundKey } from '../src/music/board'
import { presetFor, presets } from '../src/music/presets'

function overlaps(a: BoundKey, b: BoundKey) {
  return a.x < b.x + (b.w ?? 1) && b.x < a.x + (a.w ?? 1)
    && a.y < b.y + (b.h ?? 1) && b.y < a.y + (a.h ?? 1)
}

it('offers Ferris plus distinct notebook, full, TKL, 75% and 60% layouts', () => {
  expect(presetFor('ferris').keys).toBe(defaults)
  expect(presets[0]!.id).toBe('notebook')
  expect(presetFor('full').keys).toHaveLength(104)
  expect(presetFor('tkl').keys).toHaveLength(87)
  expect(presetFor('75').keys).toHaveLength(84)
  expect(presetFor('60').keys).toHaveLength(61)
  expect(presetFor('notebook').keys.find(key => key.code === 'ArrowUp')!.h).toBe(.5)
  expect(new Set(presets.map(p => JSON.stringify(boardSize(p.keys)))).size).toBe(presets.length)
})

it('keeps all pitches in their familiar finger columns despite ANSI row stagger', () => {
  for (const { keys } of presets.filter(p => !p.matrix)) {
    const notes = keys.filter(isNote)
    expect(notes).toHaveLength(30)
    for (const { code, pitch, hand, finger } of defaults.filter(isNote)) {
      expect(notes.find(key => key.code === code)).toMatchObject({ pitch, hand, finger })
    }
    const column = ['KeyQ', 'KeyA', 'KeyZ'].map(code => notes.find(key => key.code === code)!)
    expect(new Set(column.map(k => k.x)).size).toBe(3)
    expect(column.every(k => k.lane === column[0]!.x)).toBe(true)
  }
})

it('gives every standard switch a unique position and every editable key a physical code', () => {
  for (const { keys } of presets.filter(p => !p.matrix)) {
    expect(new Set(keys.map(key => key.slot)).size).toBe(keys.length)
    const editable = keys.filter(key => !key.locked)
    expect(new Set(editable.map(key => key.code)).size).toBe(editable.length)
    expect(editable.every(key => key.code && key.finger && key.label)).toBe(true)
    expect(keys.filter(key => key.locked).every(key => !key.code && key.pitch === null)).toBe(true)
    for (const [index, key] of keys.entries()) {
      expect(keys.slice(index + 1).find(other => overlaps(key, other))).toBeUndefined()
    }
  }
})

it('leaves number, arrow and numpad keys available for remapping', () => {
  const full = presetFor('full').keys
  for (const code of ['Digit1', 'ArrowRight', 'Numpad1', 'Space']) {
    expect(full.find(k => k.code === code)).toMatchObject({ pitch: null })
  }
  expect(full.find(k => k.code === 'NumpadEnter')).toMatchObject({ h: 2 })
  expect(full.find(k => k.code === 'Numpad0')).toMatchObject({ w: 2 })
  expect(presetFor('tkl').keys.some(key => key.code.startsWith('Numpad'))).toBe(false)
  expect(presetFor('60').keys.some(key => key.code.startsWith('Arrow'))).toBe(false)
})

it('reserves non-overlapping lanes even when switching on extra rows or the numpad', () => {
  for (const { keys } of presets.filter(p => !p.matrix)) {
    const lanes = new Set(keys.filter(key => !key.locked).map(k => k.lane!))
    const sorted = [...lanes].sort((a, b) => a - b)
    expect(sorted[0]).toBeGreaterThanOrEqual(0)
    expect(sorted.at(-1)! + 1).toBeLessThanOrEqual(boardSize(keys).width)
    for (const [i, x] of sorted.slice(1).entries()) expect(x - sorted[i]!).toBeGreaterThanOrEqual(1)
  }
})
