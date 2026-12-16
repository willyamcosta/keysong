import { isNote, type BoundKey } from './board'
import { editable, pitches } from './remap'
import { presetFor, presets, type PresetId } from './presets'
import { geometry } from './geometry'
import { thumbExits, type readLayout } from '../vial/import'

const key = 'keysong.bindings'
export type KeyboardChoice = { preset: PresetId, layer: number | null, keys: BoundKey[] }
export type LayerChoice = { layer: number, keys: BoundKey[] }
type Stored = { layer: number | null, keys: unknown, exits?: unknown }
type Library = { active?: PresetId, profiles: Partial<Record<PresetId, Stored>> }

export function suggestedLayer({ layers }: ReturnType<typeof readLayout>) {
  const exits = layers.flatMap((_, index) => {
    if (!thumbExits(layers, index, geometry.thumbs).size) return []
    const entry = layers.some((other, i) => i !== index && other.includes(`TO(${index})`))
    return entry ? [index] : []
  })
  return exits.length === 1 ? exits[0]! : 0
}

function encode(choice: KeyboardChoice | LayerChoice) {
  const preset = presetFor('preset' in choice ? choice.preset : 'ferris')
  const original = new Map(preset.keys.map(k => [k.slot, k.pitch]))
  const keys = choice.keys.filter(editable).map(({ slot, code, label, pitch }) => {
    const note = original.get(slot) === pitch ? undefined : pitch
    return { slot, code, label, note }
  })
  const exits = choice.keys.filter(k => k.exit).map(k => [k.slot, k.exitLayer ?? 0])
  return { layer: choice.layer, keys, exits }
}

function library(): Library {
  const saved = localStorage.getItem(key)
  if (saved) {
    try {
      const data = JSON.parse(saved)
      if (Array.isArray(data?.keys)) return { active: 'ferris', profiles: { ferris: data } }
      if (data?.profiles && typeof data.profiles === 'object' && !Array.isArray(data.profiles)) return data
    } catch { /* A new save can replace corrupt data. */ }
  }
  return { profiles: {} }
}

export function rememberBindings(choice?: KeyboardChoice | LayerChoice, remember = true) {
  try {
    const data: Library = choice ? library() : { profiles: {} }
    if (choice) {
      const id = 'preset' in choice ? choice.preset : 'ferris'
      if (remember) {
        data.profiles[id] = encode(choice)
        data.active = id
      } else {
        delete data.profiles[id]
        if (data.active === id) delete data.active
      }
    }
    if (Object.keys(data.profiles).length) localStorage.setItem(key, JSON.stringify(data))
    else localStorage.removeItem(key)
    return true
  } catch { return false }
}

function applyExits(keys: BoundKey[], exits: unknown = []) {
  if (!Array.isArray(exits)) return false
  for (const exit of exits) {
    const [slot, target] = Array.isArray(exit) ? exit : [exit, 0]
    const thumb = keys.find(k => k.thumb && k.slot === slot)
    if (!thumb || !Number.isSafeInteger(target) || target < 0) return false
    thumb.exit = true
    thumb.exitLayer = target
  }
  return true
}

function decode(original: BoundKey[], saved: Stored) {
  const keys = original.map(k => ({ ...k }))
  const positions = keys.filter(editable)
  if (!Array.isArray(saved.keys) || saved.keys.length !== positions.length) return
  const codes = new Set<string>()
  const notes = new Set<number>()
  for (const [i, item] of saved.keys.entries()) {
    const position = positions[i]!
    if (item?.slot !== position.slot) return
    const { label, code, note = position.pitch } = item
    if (typeof code !== 'string' || typeof label !== 'string' || !label) return
    if (code && codes.has(code)) return
    if (note !== null && (!pitches.includes(note) || notes.has(note))) return
    codes.add(code)
    if (note !== null) notes.add(note)
    Object.assign(position, { code, label: code ? label : '–', pitch: note })
  }
  if (applyExits(keys, saved.exits) && keys.some(isNote)) return keys
  return undefined
}

export function restoreBindings(id?: PresetId): KeyboardChoice | undefined {
  try {
    const data = library()
    const preset = presets.find(p => p.id === (id ?? data.active))
    if (!preset) return
    const saved = data.profiles[preset.id]
    if (!saved) return
    const { layer } = saved
    if (layer !== null && (!Number.isSafeInteger(layer) || layer < 0 || preset.id !== 'ferris')) return
    const keys = decode(preset.keys, saved)
    if (keys) return { preset: preset.id, layer, keys }
  } catch { return undefined }
  return undefined
}
