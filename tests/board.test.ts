import { expect, it } from 'vitest'
import { defaults as board } from './split'
import geometry from '../config/keyboard.json'
import { importMatrix } from '../src/music/matrixImport'
import { boardSize, pitchName } from '../src/music/board'

it('follows QMK coordinates and keeps matrix holes out of the keyboard', () => {
  expect(board).toHaveLength(34)
  expect(board.find(k => k.slot === 20)).toMatchObject({ hand: 'right', x: 7, y: .42 })
  expect(board.find(k => k.slot === 17)).toBeUndefined()
})

it('keeps the instrument chromatic and middle C at N', () => {
  const pitches = board.flatMap(k => k.pitch ?? []).sort((a, b) => a - b)
  expect(pitches).toEqual(Array.from({ length: 30 }, (_, i) => i + 45))
  expect(pitchName(board.find(k => k.slot === 30)!.pitch!)).toBe('C4')
})

it('shares a finger across inner columns and allows a per-slot exception', () => {
  const index = board.filter(k => k.hand === 'right' && k.finger === 'index')
  expect(index.map(k => k.slot)).toEqual([20, 21, 25, 26, 30, 31])
  const custom = importMatrix(geometry, undefined, { fingers: { 20: 'middle' } })
  expect(custom.keys.find(k => k.slot === 20)?.finger).toBe('middle')
})

it('includes the full footprint of wide and tall switches', () => {
  expect(boardSize([{ ...board[0]!, x: 4, y: 1, w: 6.25, h: 2 }])).toEqual({ width: 10.25, height: 3 })
})
