import { isNote, type BoundKey } from './board'
import { pitches } from './remap'
import { presetFor, presets, type PresetId } from './presets'
import { validateBoard, type ImportedBoard } from './matrixImport'

export type UserId = `user:${string}`
export type LayoutId = PresetId | UserId
export type Profile = { id: UserId, name: string }
export type LayerChoice = { layer: number, keys: BoundKey[] }
export type LayerId = number | `local:${string}` | null
export type LayerState = { layer: LayerId, keys: BoundKey[], title?: string }
export type KeyboardChoice = LayerState & {
  preset: PresetId | 'custom', board?: ImportedBoard, profile?: Profile, others?: LayerState[]
}
type StoredLayer = { layer: LayerId, keys: unknown, exits?: unknown, title?: string }
export type Stored = StoredLayer & {
  preset?: KeyboardChoice['preset'], name?: string | undefined, board?: unknown, others?: StoredLayer[]
}

export function layoutId(choice: KeyboardChoice): LayoutId {
  if (choice.profile) return choice.profile.id
  if (choice.preset !== 'custom') return choice.preset
  throw new Error('Imported boards need a name.')
}

export function boardFor(choice: KeyboardChoice) {
  if (choice.preset !== 'custom') return presetFor(choice.preset)
  if (!choice.board) throw new Error('Missing keyboard matrix.')
  return choice.board
}

export function layoutName(choice: KeyboardChoice) {
  return choice.profile?.name ?? boardFor(choice).name
}

export function copyLayout(choice: KeyboardChoice, name: string) {
  if (!name.trim() || name.trim().length > 64) throw new Error('Choose a layout name up to 64 characters.')
  const profile: Profile = { id: `user:${crypto.randomUUID()}`, name: name.trim() }
  return { ...choice, profile }
}

function mapped(key: BoundKey) {
  return !key.thumb && !key.locked
}

function encodeLayer(original: Map<number, number | null>, { keys, layer, title }: LayerState) {
  const bindings = keys.filter(mapped).map(({ slot, code, label, pitch }) => {
    const note = original.get(slot) === pitch ? undefined : pitch
    return { slot, code, label, note }
  })
  const exits = keys.filter(k => k.exit).map(k => [k.slot, k.exitLayer ?? 0])
  return { layer, keys: bindings, exits, ...(title && { title }) }
}

export function encode(choice: KeyboardChoice) {
  const original = new Map(boardFor(choice).keys.map(k => [k.slot, k.pitch]))
  const { preset, board, profile, others } = choice
  return {
    preset, name: profile?.name, ...encodeLayer(original, choice), ...(board && { board }),
    ...(others && { others: others.map(item => encodeLayer(original, item)) })
  }
}

function applyExits(keys: BoundKey[], exits: unknown = []) {
  if (!Array.isArray(exits)) return false
  const thumbs = keys.some(key => key.thumb)
  for (const exit of exits) {
    const [slot, target] = Array.isArray(exit) ? exit : [exit, 0]
    const key = keys.find(k => k.slot === slot)
    if (!key || key.code || key.locked || (thumbs && !key.thumb) || !Number.isSafeInteger(target) || target < 0) return false
    key.exit = true
    key.exitLayer = target
  }
  return true
}

function decodeKeys(original: BoundKey[], saved: StoredLayer) {
  const keys = original.map(k => ({ ...k }))
  const positions = keys.filter(mapped)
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

function decodeLayers(original: BoundKey[], saved: Stored) {
  const layers: LayerState[] = []
  if (saved.others !== undefined && !Array.isArray(saved.others)) return
  for (const item of [saved, ...saved.others ?? []]) {
    if (!item) return
    const { layer, title } = item
    if (typeof layer === 'string') {
      if (!/^local:[a-f0-9-]{36}$/.test(layer) || !title) return
    } else if (layer !== null && (!Number.isSafeInteger(layer) || layer < 0)) return
    if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.length > 64)) return
    if (layers.some(existing => existing.layer === layer)) return
    const keys = decodeKeys(original, item)
    if (!keys) return
    layers.push({ layer, keys, ...(title && { title }) })
  }
  const [active, ...others] = layers
  return { ...active!, ...(others.length && { others }) }
}

function restoreBoard(id: string, input: unknown) {
  if (id !== 'custom') return presets.find(item => item.id === id)
  try { return { id, board: validateBoard(input) } as const }
  catch { return undefined }
}

export function decode(id: string, saved: Stored): KeyboardChoice | undefined {
  const custom = id.startsWith('user:') && id.length > 5
  const source = restoreBoard(custom ? saved.preset ?? '' : id, saved.board)
  if (!source || (!custom && source.id === 'custom')) return
  const board = 'board' in source ? source.board : undefined
  const layers = decodeLayers('board' in source ? source.board.keys : source.keys, saved)
  if (!layers) return
  const choice = { preset: source.id, ...layers, ...(board && { board }) }
  if (!custom) return choice
  const { name } = saved
  if (typeof name !== 'string' || !name.trim() || name.length > 64) return
  return { ...choice, profile: { id: id as UserId, name: name.trim() } }
}

export function exportLayoutFile(choice: KeyboardChoice) {
  return JSON.stringify({ format: 'keysong-1', ...encode(choice), name: layoutName(choice) }, null, 2)
}

export function importLayoutFile(data: unknown) {
  if (!data || typeof data !== 'object' || !('format' in data) || data.format !== 'keysong-1') {
    throw new Error('Choose a keysong layout file.')
  }
  const choice = decode('user:import', data as unknown as Stored)
  if (!choice?.profile) throw new Error('Invalid layout. Check the matrix, notes and key assignments.')
  return copyLayout(choice, choice.profile.name)
}
