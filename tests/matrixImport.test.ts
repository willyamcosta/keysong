import { expect, it } from 'vitest'
import { gridBoard, importMatrix, matrixLayouts, validateBoard } from '../src/music/matrixImport'
import { isNote } from '../src/music/board'

function key(row: number, column: number, x = column, y = row) {
  return { matrix: [row, column], x, y }
}

const pad = {
  keyboard_name: 'Small pad',
  matrix_size: { rows: 2, cols: 4 },
  layouts: {
    Wide: { layout: [{ ...key(1, 2, 0, 0), w: 1.5, label: 'A' }, { ...key(0, 0, 1.5, 0), h: 2, label: 'KC_B' }] },
    Square: { layout: [key(0, 0), key(0, 1), key(1, 0), key(1, 1)] }
  }
}

it('offers each physical layout and computes slots from wiring rather than file order', () => {
  expect(matrixLayouts(pad)).toEqual(['Wide', 'Square'])
  expect(matrixLayouts({ layers: [['KC_A']] })).toEqual([])
  const board = importMatrix(pad)
  expect(board.name).toBe('Small pad')
  expect(board.matrix).toEqual({ matrixRows: 2, matrixCols: 4, slots: [6, 0], thumbs: [], exitSlot: -1 })
  expect(board.keys[0]).toMatchObject({ x: 0, y: 0, w: 1.5, code: 'KeyA' })
  expect(board.keys[1]).toMatchObject({ x: 1.5, h: 2, code: 'KeyB' })
  expect(importMatrix(pad, 'Square').keys.filter(isNote)).toHaveLength(4)
  expect(() => importMatrix(pad, 'Absent')).toThrow(/layout/i)
})

it('uses physical columns for split finger assignments despite stagger and shuffled wiring', () => {
  const layout = [0, 1, 2].flatMap(row =>
    [0, 1, 2, 5, 6, 7].map((x, column) => key(row, 5 - column, x, row + (x % 3) * .2)))
  layout.push(key(3, 0, 2.5, 3.6), key(3, 5, 4.5, 3.6))
  const board = importMatrix({ layouts: { split: { layout } } })
  expect(board.matrix).toMatchObject({ matrixRows: 4, matrixCols: 6, thumbs: [18, 23], exitSlot: 18 })
  expect(board.keys.filter(isNote)).toHaveLength(18)
  const first = board.keys.filter(k => k.x === 0)
  expect(new Set(first.map(k => k.finger)).size).toBe(1)
  expect(first.every(k => k.hand === 'left')).toBe(true)
  expect(board.keys.find(k => k.x === 6)?.hand).toBe('right')
  expect(board.keys.filter(k => k.thumb).every(k => !isNote(k))).toBe(true)
})

it('keeps pin dimensions, physical overrides and all extra positions on large boards', () => {
  const layout = [key(0, 0), { ...key(0, 1), hand: 'left', finger: 'ring' }, { ...key(0, 2), thumb: true }]
  const board = importMatrix({ layouts: { main: { layout } }, matrix_pins: { rows: ['r'], cols: ['a', 'b', 'c', 'd'] } })
  expect(board.matrix).toMatchObject({ matrixRows: 1, matrixCols: 4, thumbs: [2], exitSlot: 2 })
  expect(board.keys[1]).toMatchObject({ hand: 'left', finger: 'ring' })
  const large = gridBoard(5, 12)
  expect(large.keys).toHaveLength(60)
  expect(large.keys.filter(isNote)).toHaveLength(30)
  expect(validateBoard(large)).toEqual(large)
})

it('builds a grid from row-major keymap cells and skips omitted wiring positions', () => {
  const board = gridBoard(2, 4, [1, 5])
  expect(board.matrix.slots).toEqual([0, 2, 3, 4, 6, 7])
  expect(board.keys.at(-1)).toMatchObject({ x: 3, y: 1, slot: 7 })
  expect(board.keys.every(isNote)).toBe(true)
  expect(() => gridBoard(0, 3)).toThrow()
  expect(() => gridBoard(2, 3, [6])).toThrow()
  expect(() => gridBoard(2, 1, [0, 1])).toThrow()
  expect(() => gridBoard(1e9, 1e9)).toThrow()
})

it('reads VIA definition keymap coordinates, widths and option defaults', () => {
  const via = {
    name: 'Rectangle', matrix: { rows: 2, cols: 3 },
    layouts: { keymap: [['0,2', { x: .25, w: 2 }, '0,1\n\n\n0,0'], ['1,1', '1,2', '0,1\n\n\n0,1']] }
  }
  expect(matrixLayouts(via)).toEqual(['keymap'])
  const board = importMatrix(via)
  expect(board.matrix.slots).toEqual([2, 1, 4, 5])
  expect(board.keys[1]).toMatchObject({ x: 1.25, y: 0, w: 2 })
  expect(board.keys.at(-1)).toMatchObject({ x: 1, y: 1 })
})

it('rejects malformed positions, repeated switches and dimensions that would silently change slots', () => {
  const read = (layout: unknown[]) => importMatrix({ ...pad, layouts: { example: { layout } } })
  expect(() => read([key(0, 0), key(0, 0, 1, 0)])).toThrow(/duplicate/i)
  expect(() => read([key(0, 4)])).toThrow(/matrix/i)
  expect(() => read([key(2, 0)])).toThrow(/matrix/i)
  expect(() => read([key(0, 1.5)])).toThrow()
  expect(() => read([{ ...key(0, 0), h: -1 }])).toThrow()
  expect(() => read([key(0, 0, Infinity)])).toThrow()
  expect(() => read([])).toThrow()
  expect(() => read([null])).toThrow()
  expect(() => importMatrix({ layouts: { keymap: [['broken']] } })).toThrow()
})

it('round-trips sanitized board data and rejects inconsistent saved shapes', () => {
  const original = importMatrix({ ...pad, macros: ['sensitive'], vendorId: 123 })
  const data = JSON.parse(JSON.stringify(original))
  data.keys[0].extra = data.matrix.macros = data.private = 'sensitive'
  expect(validateBoard(data)).toEqual(original)
  expect(JSON.stringify(original)).not.toMatch(/sensitive|vendorId/)
  const changed = (patch: object) => validateBoard({ ...original, keys: [{ ...original.keys[0], ...patch }, original.keys[1]] })
  expect(() => changed({ slot: 0 })).toThrow()
  expect(() => changed({ x: NaN })).toThrow()
  expect(() => changed({ hand: 'unknown' })).toThrow()
  expect(() => changed({ pitch: 999 })).toThrow()
  expect(() => changed({ code: 'KeyB' })).toThrow()
  expect(() => validateBoard({ ...original, matrix: { ...original.matrix, thumbs: [0] } })).toThrow()
})

it('recovers the playable keys and thumb slots from the bundled public QMK definition', async () => {
  const { default: geometry } = await import('../config/keyboard.json')
  const { defaults } = await import('./split')
  const imported = importMatrix(geometry)
  const picked = (keys: typeof defaults) => keys.filter(isNote).map(({ slot, code, finger, hand, pitch }) =>
    ({ slot, code, finger, hand, pitch })).sort((a, b) => a.slot - b.slot)
  expect(imported.matrix.thumbs).toEqual(defaults.filter(key => key.thumb).map(key => key.slot))
  expect(picked(imported.keys)).toEqual(picked(defaults))
})

it('does not shift a finger or change a physical column when a single switch is absent', () => {
  const board = gridBoard(3, 4, [4])
  const column = board.keys.filter(key => key.x === 1)
  expect(column.map(key => key.label)).toEqual(['W', 'S', 'X'])
  expect(new Set(column.map(key => key.finger)).size).toBe(1)
})

it('keeps a numeric keypad playable when its labels are outside the letter rows', () => {
  const layout = [1, 2, 3].map((digit, col) => ({ ...key(0, col), label: 'KC_' + digit }))
  const board = importMatrix({ layouts: { pad: { layout } } })
  expect(board.keys.map(item => item.code)).toEqual(['Digit1', 'Digit2', 'Digit3'])
  expect(board.keys.every(isNote)).toBe(true)
  expect(validateBoard(board)).toEqual(board)
})

it('refuses two matrix slots drawn on the exact same key', () => {
  const layout = [key(0, 0), key(0, 1, 0, 0)]
  expect(() => importMatrix({ layouts: { main: { layout } } })).toThrow(/position/)
  const saved = gridBoard(1, 2)
  saved.keys[1]!.x = 0
  expect(() => validateBoard(saved)).toThrow(/position/)
})

it('uses each catalog definition’s explicit thumb slots and finger overrides in isolation', () => {
  const first = importMatrix(pad, 'Square', { thumbs: [4], fingers: { '0': 'ring' } })
  const second = importMatrix(pad, 'Wide', { thumbs: [], fingers: {} })
  expect(first.matrix.thumbs).toEqual([4])
  expect(first.keys[0]!.finger).toBe('ring')
  expect(second.keys[0]!.finger).toBe('pinky')
  expect(second.matrix.slots).toEqual([6, 0])
  expect(() => importMatrix(pad, 'Wide', { thumbs: [4] })).toThrow(/thumb/i)
})
