import { isNote, type BoundKey } from './board'
import { editable, pitches } from './remap'
import { presetFor, presets, type PresetId } from './presets'

export type UserId = `user:${string}`
export type LayoutId = PresetId | UserId
export type Profile = { id: UserId, name: string }
export type KeyboardChoice = { preset: PresetId, layer: number | null, keys: BoundKey[], profile?: Profile }
export type LayerChoice = { layer: number, keys: BoundKey[] }
export type Stored = { preset?: PresetId, name?: string | undefined, layer: number | null, keys: unknown, exits?: unknown }

export function layoutId(choice: KeyboardChoice) {
  return choice.profile?.id ?? choice.preset
}

function userId(id: string): id is UserId {
  return id.startsWith('user:') && id.length > 5
}

export function copyLayout(choice: KeyboardChoice, name: string) {
  if (!name.trim()) throw new Error('Give your layout a name.')
  const profile: Profile = { id: `user:${crypto.randomUUID()}`, name: name.trim() }
  return { ...choice, profile }
}

export function encode(choice: KeyboardChoice) {
  const preset = presetFor(choice.preset)
  const original = new Map(preset.keys.map(k => [k.slot, k.pitch]))
  const keys = choice.keys.filter(editable).map(({ slot, code, label, pitch }) => {
    const note = original.get(slot) === pitch ? undefined : pitch
    return { slot, code, label, note }
  })
  const exits = choice.keys.filter(k => k.exit).map(k => [k.slot, k.exitLayer ?? 0])
  return { preset: preset.id, name: choice.profile?.name, layer: choice.layer, keys, exits }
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

function decodeKeys(original: BoundKey[], saved: Stored) {
  const keys = original.map(k => ({ ...k }))
  const positions = keys.filter(editable)
  if (!Array.isArray(saved.keys) || saved.keys.length !== positions.length) return
  const codes = new Set<string>()
  const notes = new Set<number>()
  for (const [i, item] of saved.keys.entries()) {
    const position = positions[i]!
    if (item?.slot !== position.slot) return
    const { label, code, note = position.pitch } = item
    if (typeof code !== 'string' || typeof label !== 'string' || !label || label.length > 24 || code.length > 48) return
    if (code && codes.has(code)) return
    if (note !== null && (!pitches.includes(note) || notes.has(note))) return
    codes.add(code)
    if (note !== null) notes.add(note)
    Object.assign(position, { code, label: code ? label : '–', pitch: note })
  }
  if (applyExits(keys, saved.exits) && keys.some(isNote)) return keys
  return undefined
}

export function decode(id: string, saved: Stored): KeyboardChoice | undefined {
  const preset = presets.find(p => p.id === (userId(id) ? saved.preset : id))
  if (!preset) return
  const { layer, name } = saved
  if (layer !== null && (!Number.isSafeInteger(layer) || layer < 0 || !preset.matrix)) return
  const keys = decodeKeys(preset.keys, saved)
  if (!keys) return
  const choice = { preset: preset.id, layer, keys }
  if (!userId(id)) return choice
  if (typeof name !== 'string' || !name.trim() || name.length > 64) return
  return { ...choice, profile: { id, name: name.trim() } }
}

export function exportLayoutFile(choice: KeyboardChoice) {
  const data = encode(choice)
  const name = choice.profile?.name ?? presetFor(choice.preset).name
  return JSON.stringify({ format: 'keysong-1', ...data, name }, null, 2)
}

export function importLayoutFile(data: unknown) {
  if (!data || typeof data !== 'object' || !('format' in data) || data.format !== 'keysong-1') {
    throw new Error('Choose a keysong layout file.')
  }
  const choice = decode('user:import', data as unknown as Stored)
  if (!choice?.profile) throw new Error('Invalid layout. Check the preset, notes and key assignments.')
  return copyLayout(choice, choice.profile.name)
}
