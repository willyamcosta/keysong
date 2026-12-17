import { expect, it } from 'vitest'
import { importMatrix } from '../src/music/matrixImport'
import { generateLayout } from '../src/vial/generate'
import { readLayout, readMatrix } from '../src/vial/layout'

const profile = { thumbs: [1, 8, 10], fingers: { 4: 'pinky', 7: 'ring' } }
const positions = [
  { x: 5, y: 1, matrix: [1, 0] }, { x: 0, y: 1.4, matrix: [0, 3] },
  { x: 2, y: 2, matrix: [2, 0] }, { x: 1, y: 0, matrix: [0, 2] },
  { x: 4, y: 2, matrix: [2, 2] }, { x: 1, y: 1, matrix: [1, 1] },
  { x: 5, y: 0, matrix: [0, 0] }, { x: 1, y: 2, matrix: [0, 1] },
  { x: 0, y: .4, matrix: [1, 3] }
]
const keyboard = {
  matrix_size: { rows: 3, cols: 4 },
  layouts: { UNUSED: { layout: [] }, EXAMPLE: { layout: positions } }
}

it('assigns notes, fingers and codes by physical position despite shuffled and mirrored wiring', () => {
  const { keys } = importMatrix(keyboard, 'EXAMPLE', profile)
  const at = (slot: number) => keys.find(key => key.slot === slot)
  expect(at(7)).toMatchObject({ hand: 'left', code: 'KeyQ', finger: 'ring', pitch: 47 })
  expect(at(0)).toMatchObject({ hand: 'right', code: 'KeyY', finger: 'index', pitch: 62 })
  expect(at(4)).toMatchObject({ hand: 'right', code: 'KeyH', finger: 'pinky', pitch: 61 })
  expect(at(3)?.code).toBe('KeyA')
})

it('uses the same thumb positions for music input and the generated layer', () => {
  const { matrix: geometry, keys: board } = importMatrix(keyboard, 'EXAMPLE', profile)
  const layers = Array.from({ length: 3 }, () => Array<string>(12).fill('KC_NO'))
  for (const key of board) layers[0]![key.slot] = key.thumb ? 'KC_SPC' : 'KC_' + key.slot
  const exitSlot = profile.thumbs[0]!
  const result = generateLayout({ layers }, geometry, {
    sourceLayer: 0, entryLayer: 1, musicLayer: 2, entrySlot: 7, exitSlot, overrides: {}
  })
  const { layers: generated } = readLayout(result)
  expect(generated[1]![7]).toBe('TO(2)')
  expect(generated[2]![1]).toBe('TO(0)')
  expect(generated[2]![8]).toBe('KC_NO')
  expect(generated[2]![10]).toBe('KC_NO')
  expect(generated[2]![4]).toBe('KC_4')
})

it('rejects invalid layout names and repeated or missing thumb positions', () => {
  expect(() => importMatrix(keyboard, 'unknown', profile)).toThrow(/layout/i)
  expect(() => importMatrix(keyboard, 'EXAMPLE', { thumbs: [9] })).toThrow(/thumb/i)
  expect(() => importMatrix(keyboard, 'EXAMPLE', { thumbs: [1, 1] })).toThrow(/thumb/i)
})

it('rejects conflicting matrix assignments before generating a layer', () => {
  const qmk = (layout: typeof positions) => ({ matrix_pins: { cols: [0, 1, 2, 3] }, layouts: { EXAMPLE: { layout } } })
  expect(() => importMatrix(qmk([...positions, positions[0]!]), 'EXAMPLE', profile)).toThrow(/duplicate.*slot/i)
  expect(() => importMatrix(qmk([...positions, { x: 5, y: 0, matrix: [0, 4] }]), 'EXAMPLE', profile)).toThrow(/matrix/i)
  expect(importMatrix(qmk(positions.slice(1)), 'EXAMPLE', profile).keys).toHaveLength(8)
})

it('does not interpret a larger VIA export or a differently wired Vial matrix as the current keyboard', () => {
  const { matrix } = importMatrix(keyboard, 'EXAMPLE', profile)
  const row = (n: number) => Array<string>(n).fill('KC_NO')
  const flat = { layers: [row(12)] }
  expect(readMatrix(flat, matrix)).toMatchObject(flat)
  expect(() => readMatrix({ layers: [row(16)] }, matrix)).toThrow(/matrix/)
  expect(() => readMatrix({ layout: [[row(6), row(6)]] }, matrix)).toThrow(/matrix/)
  expect(readMatrix({ layout: [[row(4), row(4), row(4)]] }, matrix)).toMatchObject(flat)
})
