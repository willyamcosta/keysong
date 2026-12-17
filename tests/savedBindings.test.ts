import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { presetFor } from '../src/music/presets'
import { moveNote } from '../src/music/remap'
import { isNote } from '../src/music/board'
import { readBindings } from '../src/music/bindings'
import { defaults } from './split'
import { copyLayout, exportLayoutFile, importLayoutFile, rememberBindings, restoreBindings, savedLayouts, restoreHistory, suggestedLayer } from '../src/music/savedBindings'
import { generateLayout } from '../src/vial/generate'
import { readLayout } from '../src/vial/layout'

const slots = defaults.map(k => k.slot)
const thumbs = defaults.filter(k => k.thumb).map(k => k.slot)
const notes = defaults.filter(k => !k.thumb).map(k => k.slot)
const store = new Map<string, string>()

function generate() {
  const layers = Array.from({ length: 3 }, () => Array<string>(Math.max(...slots) + 1).fill('KC_NO'))
  const codes = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'
  notes.forEach((slot, i) => layers[0]![slot] = 'KC_' + codes[i])
  layers[0]![notes[0]!] = 'MT(MOD_LCTL,KC_QUOT)'
  layers[1]![notes[0]!] = 'KC_HOME'
  return generateLayout({ layers, macros: ['example'] }, { slots, thumbs }, {
    sourceLayer: 0, entryLayer: 1, entrySlot: notes[1]!, exitSlot: thumbs[0]!, musicLayer: 2, overrides: {}
  })
}

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: store.get.bind(store), setItem: store.set.bind(store), removeItem: store.delete.bind(store)
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('previews the generated layer and keeps punctuation distinct from QWERTY', () => {
  const layout = readLayout(generate())
  const layer = suggestedLayer(layout, thumbs)
  expect(layer).toBe(2)
  const { keys } = readBindings(layout, layer, defaults)
  expect(keys.find(k => k.slot === notes[0])).toMatchObject({ code: 'Quote', label: "'" })
  expect(keys.filter(isNote)).toHaveLength(notes.length)
  expect(store.size).toBe(0)
})

it('stores only resolved bindings on request, restores them, then forgets them on reset', () => {
  const { keys } = readBindings(generate(), 2, defaults)
  expect(restoreBindings()).toBeUndefined()
  expect(rememberBindings({ preset: 'ferris', keys, layer: 2 })).toBe(true)
  const data = [...store.values()][0]!
  expect(data).not.toMatch(/KC_HOME|MOD_LCTL|macros|example|pitch|finger|TO\(/)
  expect(restoreBindings()).toEqual({ keys, layer: 2, preset: 'ferris' })
  expect(rememberBindings()).toBe(true)
  expect(restoreBindings()).toBeUndefined()
})

it('leaves unassigned and duplicate keys out when reloading a partial layer', () => {
  const { layers } = readLayout(generate())
  layers[0]![notes[1]!] = 'KC_QUOT'
  layers[0]![notes[2]!] = 'KC_NO'
  const { keys } = readBindings({ layers }, 0, defaults)
  rememberBindings({ preset: 'ferris', keys, layer: 0 })
  const saved = restoreBindings()!
  expect(saved.layer).toBe(0)
  expect(saved.keys.filter(isNote)).toHaveLength(notes.length - 2)
  expect(saved.keys.filter(k => k.code === 'Quote')).toHaveLength(1)
  expect(saved.keys.filter(k => k.label === "'")).toHaveLength(1)
})

it('starts safely with storage unavailable or damaged', () => {
  const { keys } = readBindings(generate(), 2, defaults)
  rememberBindings({ preset: 'ferris', keys, layer: 2 })
  const stored = [...store.keys()][0]!
  store.set(stored, '{')
  expect(restoreBindings()).toBeUndefined()
  store.set(stored, JSON.stringify({ layer: 2, keys: [] }))
  expect(restoreBindings()).toBeUndefined()
  vi.stubGlobal('localStorage', undefined)
  expect(rememberBindings({ preset: 'ferris', keys, layer: 2 })).toBe(false)
  expect(restoreBindings()).toBeUndefined()
})

it('shows the actual exit thumb when reopening an exported layer', () => {
  const layout = readLayout(generate())
  const index = suggestedLayer(layout, thumbs)
  expect(readBindings(layout, index, defaults).exits).toEqual([thumbs[0]])
  expect(readBindings(layout, 0, defaults).exits).toEqual([])
  layout.layers[index]![thumbs[0]!] = 'KC_NO'
  layout.layers[index]![thumbs[1]!] = 'TO(0)'
  expect(suggestedLayer(layout, thumbs)).toBe(index)
  expect(readBindings(layout, index, defaults).exits).toEqual([thumbs[1]])
})

it('retains the selected exit position without binding it to a musical note', () => {
  const { keys } = readBindings(generate(), 2, defaults)
  rememberBindings({ preset: 'ferris', layer: 2, keys })
  const saved = restoreBindings()!.keys
  expect(saved.filter(k => k.exit).map(k => k.slot)).toEqual([thumbs[0]])
  expect(saved.filter(k => k.exit).some(isNote)).toBe(false)
})

it('detects a music layer that exits to a nonzero typing layer', () => {
  const layout = readLayout(generate())
  layout.layers[2]![thumbs[0]!] = 'TO(1)'
  expect(suggestedLayer(layout, thumbs)).toBe(2)
  const { keys } = readBindings(layout, 2, defaults)
  expect(keys.find(k => k.exit)?.exitLayer).toBe(1)
  rememberBindings({ preset: 'ferris', keys, layer: 2 })
  expect(restoreBindings()!.keys.find(k => k.exit)?.exitLayer).toBe(1)
})

it('remembers moves separately and removes only the unchecked keyboard', () => {
  const { keys } = readBindings(generate(), 2, defaults)
  rememberBindings({ preset: 'ferris', keys, layer: 2 })
  const base = presetFor('notebook').keys
  const q = base.find(k => k.code === 'KeyQ')!
  const one = base.find(k => k.code === 'Digit1')!
  const moved = moveNote(base, q.slot, one.slot)
  const choice = { keys: moved, layer: null, preset: 'notebook' as const }
  rememberBindings(choice)
  expect(restoreBindings()).toEqual(choice)
  expect(restoreBindings('ferris')?.keys).toEqual(keys)
  expect(restoreBindings('60')).toBeUndefined()
  rememberBindings(choice, false)
  expect(restoreBindings('notebook')).toBeUndefined()
  expect(restoreBindings('ferris')?.keys).toEqual(keys)
})

it('reads older ferris bindings before and after saving a different preset', () => {
  const { keys } = readBindings(generate(), 2, defaults)
  const saved = keys.filter(k => !k.thumb).map(({ slot, code, label }) => ({ slot, code, label }))
  store.set('keysong.bindings', JSON.stringify({ layer: 2, keys: saved, exits: [thumbs[0]] }))
  expect(restoreBindings()).toEqual({ preset: 'ferris', layer: 2, keys })
  rememberBindings({ preset: 'full', keys: presetFor('full').keys, layer: null })
  expect(restoreBindings('ferris')?.keys).toEqual(keys)
})

it('keeps named copies independent from each other and their starting preset', () => {
  const base = presetFor('notebook').keys
  const first = copyLayout({ keys: base, layer: null, preset: 'notebook' }, 'Studio')
  expect(rememberBindings(first)).toBe(true)
  const second = copyLayout(first, 'Practice')
  const q = base.find(k => k.code === 'KeyQ')!
  const one = base.find(k => k.code === 'Digit1')!
  second.keys = moveNote(second.keys, q.slot, one.slot)
  expect(rememberBindings(second)).toBe(true)
  expect(restoreBindings()).toEqual(second)
  expect(restoreBindings(first.profile.id)).toEqual(first)
  expect(restoreBindings('notebook')).toBeUndefined()
  expect(savedLayouts().map(item => item.profile!.name)).toEqual(['Studio', 'Practice'])
  const renamed = { ...second, profile: { ...second.profile, name: 'Stage' } }
  expect(rememberBindings(renamed)).toBe(true)
  expect(restoreBindings()?.profile?.name).toBe('Stage')
  expect(rememberBindings(first, { remove: second.profile.id })).toBe(true)
  expect(restoreBindings()).toEqual(first)
  expect(restoreBindings(second.profile.id)).toBeUndefined()
})

it('round-trips portable layouts as new copies and never exports the original VIA metadata', () => {
  const { keys } = readBindings(generate(), 2, defaults)
  const layout = copyLayout({ keys, layer: 2, preset: 'ferris' }, 'Studio')
  const encoded = exportLayoutFile(layout)
  expect(encoded).not.toMatch(/macros|example|KC_HOME|MOD_LCTL|TO\(|user:/)
  const imported = importLayoutFile(JSON.parse(encoded))
  expect(imported.profile.id).not.toBe(layout.profile.id)
  expect(imported.profile.name).toBe('Studio')
  expect(imported.keys).toEqual(keys)
  expect(imported.layer).toBe(2)
  const bad = JSON.parse(encoded)
  bad.keys[1].code = bad.keys[0].code
  expect(() => importLayoutFile(bad)).toThrow()
  expect(() => importLayoutFile({ ...bad, preset: 'unknown' })).toThrow()
})

it('remembers undo across reloads and keeps it out of the portable layout', () => {
  const base = { keys: presetFor('notebook').keys, preset: 'notebook' as const, layer: null }
  const copy = copyLayout(base, 'Jazz')
  const renamed = { ...copy, profile: { ...copy.profile, name: 'Pop' } }
  rememberBindings(copy)
  rememberBindings(renamed, { history: [copy] })
  rememberBindings(base)
  expect(restoreHistory(base.preset)).toEqual([])
  expect(restoreHistory(copy.profile.id)).toEqual([copy])
  expect(exportLayoutFile(renamed)).not.toContain('Jazz')
  rememberBindings(base, { remove: copy.profile.id })
  expect(restoreHistory(copy.profile.id)).toEqual([])
})

it('rejects a profile without any playable notes before replacing a working one', () => {
  const original = { keys: presetFor('notebook').keys, preset: 'notebook' as const, layer: null }
  rememberBindings(original)
  const keys = original.keys.map(key => ({ ...key, pitch: null }))
  expect(rememberBindings({ ...original, keys })).toBe(false)
  expect(restoreBindings()).toEqual(original)
})
