import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { board, slots } from '../src/music/board'
import { generateLayout, type LayerOptions } from '../src/vial/generate.ts'
import { importLayer } from '../src/vial/import.ts'

const thumbs = board.filter(key => key.thumb).map(key => key.slot)
const exampleBoard = { slots, thumbs }
const options = { sourceLayer: 0, musicLayer: 3, entryLayer: 1, entrySlot: 4, exitSlot: thumbs[0]!, overrides: {} }

function example() {
  const layers = Array.from({ length: 4 }, () => Array<string>(40).fill('KC_NO'))
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234'
  board.filter(k => !k.thumb).forEach((k, i) => layers[0]![k.slot] = 'KC_' + letters[i])
  layers[0]![0] = 'MT(MOD_LCTL,KC_A)'
  layers[0]![1] = 'LT(1,KC_B)'
  for (const slot of thumbs) layers[0]![slot] = 'KC_SPC'
  return { layers, macros: ['untouched'] }
}

it('unwraps mod and layer taps and warns about duplicates including aliases', () => {
  const { keys, warnings } = importLayer(example(), 0, slots)
  expect(keys.get(0)).toEqual({ code: 'KeyA', label: 'A' })
  expect(keys.get(1)?.code).toBe('KeyB')
  expect(warnings).toContainEqual(expect.stringMatching(/tap-hold.*0.*1/i))
  expect(warnings).toContainEqual(expect.stringMatching(/duplicate space/i))
  const aliases = { layers: [['KC_ENT', 'KC_ENTER']] }
  expect(importLayer(aliases, 0, [0, 1]).warnings.join()).toMatch(/duplicate/i)
})

it('rejects malformed keycodes, missing layers, and truncated matrices', () => {
  expect(() => importLayer({ layers: [[false]] }, 0, slots)).toThrow(/keycodes/)
  expect(() => importLayer(example(), -1, slots)).toThrow(/layer/)
  expect(() => importLayer({ layers: [['KC_A']] }, 0, slots)).toThrow(/matrix/)
})

it('changes only the requested slot and layer, with no thumb action except exit', () => {
  const input = example()
  const result = generateLayout(input, exampleBoard, options)
  const expected = example()
  expected.layers[1]![4] = 'TO(3)'
  const layer = [...expected.layers[0]!]
  layer[0] = 'KC_A'
  layer[1] = 'KC_B'
  for (const slot of thumbs) layer[slot] = slot === options.exitSlot ? 'TO(0)' : 'KC_NO'
  expected.layers[3] = layer
  expect(result).toEqual(expected)
  expect(input).toEqual(example())
  expect(importLayer(result, 3, slots, thumbs).warnings).toEqual([])
})

it('protects occupied entry keys and checks the whole destination for prior use', () => {
  const input = example()
  input.layers[1]![4] = 'KC_TRNS'
  expect(() => generateLayout(input, exampleBoard, options)).toThrow(/Entry slot.*in use/)
  const nonempty = example()
  nonempty.layers[3]![19] = 'KC_A'
  expect(() => generateLayout(nonempty, exampleBoard, options)).toThrow(/Layer.*in use/)
})

it('rejects absent slots, conflicting overrides, and binding thumbs', () => {
  const build = (changes: Partial<LayerOptions>) => generateLayout(example(), exampleBoard, { ...options, ...changes })
  expect(() => build({ entrySlot: 19 })).toThrow(/physical/)
  expect(() => build({ exitSlot: 0 })).toThrow(/thumb/)
  expect(() => build({ overrides: { 1: 'KC_A' } })).toThrow(/Duplicate/)
  expect(() => build({ overrides: { 2: 'LT(3,KC_ENT)' } })).toThrow(/plain keycode/)
  expect(() => build({ overrides: { [thumbs[1]!]: 'KC_1' } })).toThrow(/thumb/)
})

it('writes a new file with overrides and refuses to clobber any existing file', ({ onTestFinished }) => {
  const folder = mkdtempSync(join(tmpdir(), 'keysong-'))
  onTestFinished(() => rmSync(folder, { recursive: true }))
  const source = join(folder, 'input.json')
  const output = join(folder, 'keyboard.json')
  const original = JSON.stringify(example())
  writeFileSync(source, original)
  const run = (file: string) => spawnSync(process.execPath, [
    '--experimental-strip-types', 'scripts/vial.ts', source, file, '1', '4', '3', '2=KC_9',
  ], { encoding: 'utf8' })
  expect(run(source).stderr).toContain('EEXIST')
  expect(readFileSync(source, 'utf8')).toBe(original)
  expect(run(output).status).toBe(0)
  expect(JSON.parse(readFileSync(output, 'utf8')).layers[3][2]).toBe('KC_9')
  expect(run(output).stderr).toContain('EEXIST')
})
