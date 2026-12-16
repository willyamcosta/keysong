import { expect, it } from 'vitest'
import { mapGeometry } from '../src/music/geometry'
import { buildBoard } from '../src/music/board'
import { defaultLayer } from '../src/music/bindings'
import { generateLayout } from '../src/vial/generate'
import { readLayout, readMatrix } from '../src/vial/layout'

const profile = {
  layout: 'EXAMPLE', leftThumbs: [8, 1], rightThumbs: [10],
  leftColumns: ['ring', 'index'], rightColumns: ['index'],
  lowestPitch: 48, columnStep: 3, rowStep: 1
}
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
  const geometry = mapGeometry(keyboard, profile)
  const board = buildBoard({ 4: 'pinky' }, profile, geometry)
  expect(board.filter(k => !k.thumb).map(k => k.slot)).toEqual([7, 2, 0, 3, 5, 4])
  expect(board[0]).toMatchObject({ hand: 'left', pitch: 49, finger: 'ring' })
  expect(board[2]).toMatchObject({ hand: 'right', pitch: 55, finger: 'index' })
  expect(board[5]).toMatchObject({ hand: 'right', pitch: 54, finger: 'pinky' })
  const codes = defaultLayer(geometry, [['KC_Q', 'KC_W', 'KC_U'], ['KC_A', 'KC_S', 'KC_J']])
  expect(codes[7]).toBe('KC_Q')
  expect(codes[0]).toBe('KC_U')
  expect(codes[4]).toBe('KC_J')
})

it('uses the same thumb positions for music input and the generated layer', () => {
  const geometry = mapGeometry(keyboard, profile)
  const board = buildBoard({}, profile, geometry)
  const layers = Array.from({ length: 3 }, () => Array<string>(12).fill('KC_NO'))
  for (const key of board) layers[0]![key.slot] = key.thumb ? 'KC_SPC' : 'KC_' + key.slot
  const { exitSlot } = geometry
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

it('rejects inconsistent geometry, thumb positions and default key rows', () => {
  expect(() => mapGeometry(keyboard, { ...profile, layout: 'unknown' })).toThrow(/layout/i)
  expect(() => mapGeometry(keyboard, { ...profile, leftThumbs: [9] })).toThrow(/thumb/i)
  expect(() => mapGeometry(keyboard, { ...profile, rightThumbs: [1] })).toThrow(/thumb/i)
  expect(() => mapGeometry(keyboard, { ...profile, rightColumns: [] })).toThrow(/column/i)
  expect(() => defaultLayer(mapGeometry(keyboard, profile), [['KC_Q']])).toThrow(/row/i)
})

it('rejects conflicting matrix assignments before generating a layer', () => {
  const qmk = (layout: typeof positions) => ({ matrix_pins: { cols: [0, 1, 2, 3] }, layouts: { EXAMPLE: { layout } } })
  expect(() => mapGeometry(qmk([...positions, positions[0]!]), profile)).toThrow(/duplicate.*slot/i)
  expect(() => mapGeometry(qmk([...positions, { x: 5, y: 0, matrix: [0, 4] }]), profile)).toThrow(/matrix/i)
  expect(() => mapGeometry(qmk(positions.slice(1)), profile)).toThrow(/same number of rows/i)
})

it('does not interpret a larger VIA export or a differently wired Vial matrix as the current keyboard', () => {
  const matrix = mapGeometry(keyboard, profile)
  const row = (n: number) => Array<string>(n).fill('KC_NO')
  const flat = { layers: [row(12)] }
  expect(readMatrix(flat, matrix)).toMatchObject(flat)
  expect(() => readMatrix({ layers: [row(16)] }, matrix)).toThrow(/matrix/)
  expect(() => readMatrix({ layout: [[row(6), row(6)]] }, matrix)).toThrow(/matrix/)
  expect(readMatrix({ layout: [[row(4), row(4), row(4)]] }, matrix)).toMatchObject(flat)
})
