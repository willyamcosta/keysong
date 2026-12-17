import { expect, it } from 'vitest'
import { initialPreset } from '../src/music/presets'
import { copyLayout, decode, encode, exportLayoutFile, importLayoutFile, type KeyboardChoice } from '../src/music/layoutCodec'
import { activateLayer, layersOf, removeLayer, renameLayer } from '../src/music/layerBank'
import { moveNote } from '../src/music/remap'

const original: KeyboardChoice = { preset: initialPreset.id, keys: initialPreset.keys, layer: null }

function editLayer(choice: KeyboardChoice) {
  const { keys } = choice
  const first = keys.find(key => key.code === 'KeyA')!
  const next = keys.find(key => key.code === 'KeyQ')!
  return { ...choice, keys: moveNote(keys, first.slot, next.slot) }
}

it('edits, names and switches local layers independently without requiring firmware', () => {
  const first = activateLayer(original, { layer: 1, keys: original.keys })
  const second = renameLayer(editLayer(first), 1, 'Practice')
  const stored = decode(original.preset, encode(second))!
  expect(stored.keys).toEqual(second.keys)
  const [base, custom] = layersOf(stored)
  expect(custom?.title).toBe('Practice')
  expect(activateLayer(stored, base!).keys).toEqual(original.keys)
  expect(removeLayer(stored, 1).keys).toEqual(original.keys)
})

it('replaces only the requested layer, keeping other layers in a portable layout', () => {
  const copy = copyLayout(original, 'Mobile')
  const first = activateLayer(copy, { layer: 5, keys: original.keys })
  const second = activateLayer(first, { layer: 2, keys: original.keys })
  const changed = activateLayer(second, { layer: 5, keys: editLayer(original).keys })
  const imported = importLayoutFile(JSON.parse(exportLayoutFile(changed)))
  expect(layersOf(imported).map(l => l.layer)).toEqual([null, 2, 5])
  expect(imported.layer).toBe(5)
  expect(imported.keys).toEqual(changed.keys)
  expect(layersOf(imported)[1]?.keys).toEqual(original.keys)
})

it('rejects a corrupt secondary layer without silently losing it', () => {
  const active = activateLayer(original, { layer: 1, keys: original.keys })
  const data = JSON.parse(exportLayoutFile(active))
  data.others[0].keys.pop()
  expect(() => importLayoutFile(data)).toThrow()
})

it('saves a custom matrix and its ordinary exit key without retaining firmware metadata', async () => {
  const { gridBoard } = await import('../src/music/matrixImport')
  const { readBindings } = await import('../src/music/bindings')
  const board = gridBoard(2, 3)
  const choice = copyLayout({ preset: 'custom', board, keys: board.keys, layer: null }, 'Small pad')
  const file = { layers: [Array(6).fill('KC_NO'), ['KC_L', 'TO(0)', 'KC_F', 'KC_A', 'KC_D', 'KC_E']], macros: ['private'] }
  const { keys } = readBindings(file, 1, choice.keys)
  const active = activateLayer(choice, { layer: 1, keys })
  const text = exportLayoutFile(active)
  expect(text).not.toMatch(/private|macros|TO\(/)
  const restored = importLayoutFile(JSON.parse(text))
  expect(restored.board).toEqual(board)
  expect(restored.keys[1]).toMatchObject({ exit: true, code: '', exitLayer: 0 })
  expect(layersOf(restored)[0]!.keys).toEqual(board.keys)
})

it('keeps named practice layers separate from numbered hardware layers through reload and transfer', async () => {
  const { newLayer } = await import('../src/music/layerBank')
  const practice = newLayer(editLayer(original), 'Practice')
  const imported = activateLayer(practice, { layer: 1, keys: original.keys })
  const restored = importLayoutFile(JSON.parse(exportLayoutFile(imported)))
  const list = layersOf(restored)
  expect(list).toHaveLength(3)
  expect(restored.title).toBeUndefined()
  const named = list.find(layer => layer.title === 'Practice')!
  expect(activateLayer(restored, named).keys).toEqual(practice.keys)
  expect(removeLayer(restored, named.layer!).layer).toBe(1)
})

it('resets notes without removing firmware exits or changing the input layer', async () => {
  const { resetLayer } = await import('../src/music/layerBank')
  const edited = editLayer(original)
  const [a, q] = ['KeyA', 'KeyQ'].map(code => edited.keys.find(k => k.code === code)!)
  const keys = edited.keys.map(key => {
    if (key === a) return { ...key, code: 'KeyX2', label: '2' }
    if (key === q) return { ...key, code: '', exit: true, exitLayer: 0 }
    return key
  })
  const result = resetLayer(activateLayer(original, { keys, layer: 3 }))
  expect(result.keys.find(k => k.code === 'KeyX2')!.pitch).toBe(q!.pitch)
  expect(result.keys.find(k => k.exit)?.exitLayer).toBe(0)
  expect(result.layer).toBe(3)
})

it('previews refreshed firmware against the destination layer’s edited notes', async () => {
  const { keysForLayer } = await import('../src/music/layerBank')
  const edited = editLayer(activateLayer(original, { layer: 3, keys: original.keys }))
  const active = activateLayer(edited, { layer: 0, keys: original.keys })
  expect(keysForLayer(active, 3)).toEqual(edited.keys)
  expect(keysForLayer(active, 2)).toEqual(active.keys)
})
