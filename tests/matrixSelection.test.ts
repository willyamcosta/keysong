import { expect, it } from 'vitest'
import { gridBoard } from '../src/music/matrixImport'
import { copyLayout, type KeyboardChoice } from '../src/music/layoutCodec'
import { initialPreset } from '../src/music/presets'
import { readLayout } from '../src/vial/layout'
import { matchingBoards, matrixGrid } from '../src/music/matrixSelection'

const standard = { preset: initialPreset.id, layer: null, keys: initialPreset.keys }
function grid(rows: number, cols: number) {
  const board = gridBoard(rows, cols)
  return copyLayout({ preset: 'custom', keys: board.keys, layer: null, board }, board.name)
}

it('matches only explicitly configured matrices without selecting a preset by size', () => {
  const data = readLayout({ layers: [Array(8).fill('KC_A')] })
  const choices: KeyboardChoice[] = [standard, grid(2, 4), grid(4, 2), grid(2, 3)]
  expect(matchingBoards(data, choices)).toEqual(choices.slice(1, 3))
  expect(matrixGrid(data)).toBeUndefined()
  expect(matrixGrid(data, 2)?.matrix).toMatchObject({ matrixRows: 4, matrixCols: 2 })
  expect(() => matrixGrid(data, 3)).toThrow()
})

it('respects Vial row boundaries and holes without needing a bundled board', () => {
  const data = readLayout({ layout: [[['KC_A', -1, 'KC_B'], ['KC_C', 'KC_D', -1]]] })
  expect(matchingBoards(data, [standard, grid(3, 2), grid(2, 3)])).toEqual([])
  expect(matrixGrid(data)?.matrix).toMatchObject({ matrixRows: 2, matrixCols: 3, slots: [0, 2, 3, 4] })
})
