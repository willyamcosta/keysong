import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { readBindings } from '../src/music/bindings'
import { isNote, type BoundKey } from '../src/music/board'
import { gridBoard } from '../src/music/matrixImport'
import { decode, encode } from '../src/music/layoutCodec'
import { LayerPreview } from '../src/ui/LayerPreview'
import { generateLayout } from '../src/vial/generate'
import { readLayout } from '../src/vial/layout'

const current: BoundKey[] = [3, 0, 1].map((slot, index) => ({
  x: index, y: 0, slot, thumb: false, code: 'KeyX', label: 'X',
  finger: 'index', hand: 'right', pitch: 60 + index, w: index === 2 ? 1.5 : 1
}))
const matrix = { matrixRows: 2, matrixCols: 2, slots: [3, 0, 1], thumbs: [], exitSlot: -1 }
const options = { sourceLayer: 0, musicLayer: 2, entryLayer: 1, entrySlot: 1, exitSlot: 0, overrides: {} }
const input = { layers: [
  ['KC_D', 'MT(MOD_LCTL,KC_B)', 'KC_NO', 'KC_A'],
  ['KC_X', 'KC_NO', 'KC_NO', 'KC_NO'],
  ['KC_NO', 'KC_NO', 'KC_NO', 'KC_NO']
] }

it('previews by matrix slot without changing assignments or inventing missing switches', () => {
  const { keys, warnings } = readBindings(input, 0, current)
  expect(keys.map(key => [key.slot, key.code, key.pitch])).toEqual([[3, 'KeyA', 60], [0, 'KeyD', 61], [1, 'KeyB', 62]])
  expect(warnings.join()).toMatch(/tap-hold.*1/i)
  expect(current.map(key => key.code)).toEqual(['KeyX', 'KeyX', 'KeyX'])
})

it('reserves an explicit exit on a board without thumbs and clears it on switching layers', () => {
  const result = generateLayout(input, matrix, options)
  const { keys, exits } = readBindings(result, 2, current)
  expect(exits).toEqual([0])
  expect(keys[1]).toMatchObject({ code: '', exit: true, exitLayer: 0, pitch: 61 })
  expect(keys.filter(isNote).map(key => key.label)).toEqual(['A', 'B'])
  expect(readLayout(result).layers[1]?.[1]).toBe('TO(2)')
  const regular = readBindings(result, 0, keys).keys[1]!
  expect(regular.code).toBe('KeyD')
  expect(regular.exit).toBeFalsy()
  expect(regular.exitLayer).toBeUndefined()
  expect(input.layers[1]![1]).toBe('KC_NO')
})

it('rejects a replacement on the exit and still guards thumb-only exits on split boards', () => {
  expect(() => generateLayout(input, matrix, { ...options, overrides: { 0: 'KC_A' } })).toThrow(/exit/i)
  expect(() => generateLayout(input, { ...matrix, thumbs: [3] }, options)).toThrow(/thumb/i)
  expect(() => generateLayout(input, matrix, { ...options, exitSlot: 2 })).toThrow(/physical/i)
})

it('uses the imported board’s reserved keys and thumb positions when previewing', () => {
  const custom = current.map(key => key.slot === 0 ? { ...key, thumb: true, pitch: null } : key)
  custom[2] = { ...current[2]!, locked: true, pitch: null, code: '', label: 'Fn' }
  const { keys, count } = readBindings(input, 0, custom)
  expect(count).toBe(1)
  expect(keys[1]).toMatchObject({ thumb: true, code: '' })
  expect(keys[2]).toMatchObject({ locked: true, code: '', label: 'Fn' })
})

it('uses physical widths, wiring and the chosen matrix size for the layer preview', () => {
  const markup = renderToStaticMarkup(createElement(LayerPreview, {
    matrix, keyboard: { preset: 'custom', layer: null, keys: current }, layout: input, layer: 0, load: () => {}
  }))
  expect(markup).toContain('2 × 2')
  expect(markup).toContain('viewBox="0 0 112 32"')
  expect(markup).toContain('width="45"')
  expect(markup).toContain('Load layer 0 in editor')
})

it('preserves ordinary switches and the active exit when saving a generated layer', () => {
  const board = gridBoard(2, 2, [2])
  const { keys } = readBindings(generateLayout(input, board.matrix, options), 2, board.keys)
  const stored = encode({ preset: 'custom', board, keys, layer: 2, profile: { id: 'user:test', name: 'Test' } })
  expect(decode('user:test', stored)?.keys).toEqual(keys)
})

it('labels an ordinary exit accurately and keeps it visible in compact practice', async () => {
  const { EditableBoard } = await import('../src/ui/EditableBoard')
  const { boardFrame } = await import('../src/stage/surface')
  const { keys } = readBindings(generateLayout(input, matrix, options), 2, current)
  expect(boardFrame(keys, true).keys).toContain(keys[1])
  const markup = renderToStaticMarkup(createElement(EditableBoard, { keys, selected: undefined, choose() {} }))
  expect(markup).toContain('aria-label="Exit to layer 0"')
  expect(markup).not.toContain('C♯4')
})

it('allows the pitch under an ordinary exit to be played elsewhere', async () => {
  const { assignNote } = await import('../src/music/remap')
  const { keys } = readBindings(generateLayout(input, matrix, options), 2, current)
  const changed = assignNote(keys, 3, 61)
  expect(changed[0]!.pitch).toBe(61)
  expect(changed[1]).toMatchObject({ exit: true, exitLayer: 0, code: '', pitch: null })
})
