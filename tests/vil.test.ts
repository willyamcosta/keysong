import { expect, it } from 'vitest'
import { generateLayout } from '../src/vial/generate.ts'
import { importLayer, readLayout } from '../src/vial/import.ts'

const matrix = { slots: [0, 1, 3, 4, 5], thumbs: [4, 5] }
const options = { sourceLayer: 0, musicLayer: 2, entryLayer: 1, entrySlot: 1, exitSlot: 4, overrides: {} }

function nativeLayout() {
  const base = [['LCTL_T(KC_X)', 'LT1(KC_A)', -1], ['KC_B', 'KC_B', 'LT2(KC_A)']]
  const entry = [['KC_TRNS', 'KC_NO', -1], ['KC_TRANSPARENT', 'KC_NO', 'KC_NO']]
  const blank = [['KC_NO', 'KC_NO', -1], ['KC_NO', 'KC_NO', 'KC_NO']]
  return {
    version: 1, uid: 1, settings: { 1: 100 }, encoder_layout: [[['KC_A', 'KC_B']]],
    layout: [base, entry, blank], macro: [['a', 'b']]
  }
}

it('normalizes the Vial matrix in row order and recognizes native layer and mod taps', () => {
  const fromFile = readLayout(nativeLayout())
  expect(fromFile.layers[2]).toEqual(Array(6).fill('KC_NO'))
  const { keys, warnings } = importLayer(fromFile, 0, matrix.slots, matrix.thumbs)
  expect([...keys.values()].map(key => key.code)).toEqual(['KeyX', 'KeyA', 'KeyB'])
  expect(warnings).toEqual([expect.stringMatching(/tap-hold.*0, 1/i)])
})

it('resolves transparent keys against layer zero and retains inherited warnings', () => {
  const { keys, warnings } = importLayer(nativeLayout(), 1, matrix.slots, matrix.thumbs)
  expect(keys.get(0)?.code).toBe('KeyX')
  expect(keys.get(3)?.code).toBe('KeyB')
  expect(keys.has(1)).toBe(false)
  expect(warnings).toContainEqual(expect.stringMatching(/transparent.*layer 0/i))
  expect(warnings).toContainEqual(expect.stringMatching(/tap-hold.*0/i))
})

it('omits thumbs from bindings, duplicate checks, and unsupported key warnings in VIA', () => {
  const data = { layers: [['KC_X', 'KC_X', 'LT(2,KC_X)', 'KC_LGUI']] }
  const { keys, warnings } = importLayer(data, 0, [0, 1, 2, 3], [1, 2, 3])
  expect(warnings).toEqual([])
  expect([...keys.keys()]).toEqual([0])
})

it('retains Vial holes and unrelated fields for both raw and previewed layouts', () => {
  const input = nativeLayout()
  const expected = nativeLayout()
  expected.layout[1]![0]![1] = 'TO(2)'
  expected.layout[2] = [['KC_X', 'KC_A', -1], ['KC_B', 'TO(0)', 'KC_NO']]
  for (const source of [input, readLayout(input)]) {
    const generated = generateLayout(source, matrix, options)
    expect(generated).toEqual(expected)
    expect(readLayout(source).layers[2]).toEqual(Array(6).fill('KC_NO'))
  }
  expect(input).toEqual(nativeLayout())
})

it('keeps 64-bit Vial identifiers exact through preview, generation, and serialization', () => {
  const text = JSON.stringify(nativeLayout()).replace('"uid":1', '"uid":18446744073709551615')
  for (const data of [text, readLayout(text)]) {
    const generated = generateLayout(data, matrix, options)
    expect(JSON.stringify(generated)).toContain('"uid":18446744073709551615')
  }
})

it('rejects inconsistent row widths and a physical key mapped to a Vial hole', () => {
  const malformed = nativeLayout()
  malformed.layout[1]![1]!.pop()
  expect(() => readLayout(malformed)).toThrow(/matrix/i)
  const wrongBoard = { ...matrix, slots: [...matrix.slots, 2] }
  expect(() => generateLayout(nativeLayout(), wrongBoard, options)).toThrow(/matrix/i)
})
