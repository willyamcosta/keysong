import { it, expect } from 'vitest'
import { readBindings } from '../src/music/bindings'
import { defaults } from './split'
import { isNote } from '../src/music/board'

it('uses standard US keys and leaves every thumb out of music input', () => {
  expect(defaults.filter(isNote)).toHaveLength(30)
  expect(defaults.find(k => k.code === 'Semicolon')?.hand).toBe('right')
  expect(defaults.filter(k => k.thumb && k.code)).toEqual([])
})

it('does not create unreachable pitches when a layout has duplicates', () => {
  const layer = Array<string>(40).fill('KC_NO')
  layer[0] = layer[1] = 'KC_P'
  const { keys, warnings } = readBindings({ layers: [layer] }, 0, defaults)
  expect(keys.filter(isNote)).toHaveLength(1)
  expect(keys.filter(k => k.label === 'P')).toHaveLength(1)
  expect(warnings.join()).toMatch(/Duplicate P/)
})
