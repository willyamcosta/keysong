import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it, onTestFinished } from 'vitest'
import { exportLayoutFile } from '../src/music/layoutCodec'
import { importMatrix } from '../src/music/matrixImport'

const script = fileURLToPath(new URL('../scripts/vial.ts', import.meta.url))
const layout = [3, 0, 1].map(slot => ({ x: slot % 2, y: Math.floor(slot / 2), matrix: [Math.floor(slot / 2), slot % 2] }))
const qmk = { layouts: { pad: { layout } } }
const firmware = { layers: [
  ['KC_D', 'MT(MOD_LALT,KC_B)', 'KC_NO', 'KC_A'],
  ['KC_X', 'KC_NO', 'KC_NO', 'KC_NO'],
  ['KC_NO', 'KC_NO', 'KC_NO', 'KC_NO']
] }

function fixture(definition: unknown = qmk, input: unknown = firmware) {
  const cwd = mkdtempSync(join(tmpdir(), 'keysong-cli-'))
  onTestFinished(() => rmSync(cwd, { recursive: true }))
  const read = (file: string) => readFileSync(join(cwd, file), 'utf8')
  writeFileSync(join(cwd, 'input.json'), JSON.stringify(input))
  writeFileSync(join(cwd, 'board.json'), JSON.stringify(definition))
  const run = (...options: string[]) => spawnSync(process.execPath, [
    '--experimental-strip-types', script, 'input.json', 'out.json', '1', '1', '2', ...options
  ], { cwd, encoding: 'utf8' })
  return { run, read, written: () => existsSync(join(cwd, 'out.json')) }
}

it('requires one matrix source and an explicit exit for a board without thumbs', () => {
  const { run, written } = fixture()
  expect(run().stderr).toMatch(/--matrix.*--preset/)
  expect(run('--matrix=board.json', '--preset=other').stderr).toMatch(/--matrix.*--preset/)
  expect(run('--preset=unknown').stderr).toMatch(/preset/i)
  expect(run('--matrix=board.json').stderr).toMatch(/--exit/)
  expect(run('--matrix=board.json', '--exit=2').stderr).toMatch(/physical/)
  expect(written()).toBe(false)
})

it('selects the requested physical variant and writes a new sparse layout exactly once', () => {
  const { run, read } = fixture({ layouts: { other: { layout: layout.slice(0, 1) }, ...qmk.layouts } })
  expect(run('--matrix=board.json', '--exit=0').stderr).toMatch(/--layout/)
  const create = () => run('--layout=pad', '--matrix=board.json', '--exit=0', '3=KC_7')
  const first = create()
  expect(first.status, first.stderr).toBe(0)
  expect(JSON.parse(read('out.json')).layers).toEqual([
    firmware.layers[0], ['KC_X', 'TO(2)', 'KC_NO', 'KC_NO'], ['TO(0)', 'KC_B', 'KC_NO', 'KC_7']
  ])
  expect(create().stderr).toMatch(/EEXIST/)
  expect(read('input.json')).toBe(JSON.stringify(firmware))
})

it('preserves Vial holes and reserves only the provided thumb positions on a VIA matrix', () => {
  const via = { matrix: { rows: 2, cols: 2 }, layouts: { keymap: [['0,0', '0,1'], ['1,1']] } }
  const native = { layout: firmware.layers.map(row => [row.slice(0, 2), [-1, row[3]]]) }
  const { run, read } = fixture(via, native)
  const generate = (...options: string[]) => run('--matrix=board.json', '--thumbs=3,0', ...options)
  expect(generate('--exit=1').stderr).toMatch(/thumb/)
  const result = generate()
  expect(result.status, result.stderr).toBe(0)
  expect(JSON.parse(read('out.json')).layout[2]).toEqual([['KC_NO', 'KC_B'], [-1, 'TO(0)']])
})

it('uses the embedded wiring and thumb assignments of a keysong custom layout export', () => {
  const positions = layout.map((key, i) => ({ ...key, thumb: i === 0 }))
  const board = importMatrix({ layouts: { pad: { layout: positions } } })
  const data = JSON.parse(exportLayoutFile({ preset: 'custom', board, keys: board.keys, layer: null }))
  const { run, read } = fixture(data)
  const result = run('--matrix=board.json')
  expect(result.status, result.stderr).toBe(0)
  expect(JSON.parse(read('out.json')).layers[2]).toEqual(['KC_D', 'KC_B', 'KC_NO', 'TO(0)'])
  data.board.matrix.slots[0] = 2
  expect(fixture(data).run('--matrix=board.json').stderr).toMatch(/matrix/)
})

it('rejects mis-sized keymaps, non-physical thumbs and repeated exit options', () => {
  const { run, written } = fixture()
  expect(run('--matrix=board.json', '--thumbs=2').stderr).toMatch(/thumb/)
  expect(run('--matrix=board.json', '--exit=0', '--exit=1').stderr).toMatch(/--exit/)
  expect(written()).toBe(false)
  const tiny = fixture(qmk, { layers: [['KC_A']] })
  expect(tiny.run('--matrix=board.json', '--exit=0').stderr).toMatch(/2 × 2/)
  expect(tiny.written()).toBe(false)
})
