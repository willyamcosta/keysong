import { bindKeys, board, isNote, type Binding, type BoundKey } from './board'
import { geometry } from './geometry'
import { thumbExits, type readLayout } from '../vial/import'

const key = 'keysong.bindings'
const playable = board.filter(k => !k.thumb)
export type LayerChoice = { layer: number, keys: BoundKey[] }

export function suggestedLayer({ layers }: ReturnType<typeof readLayout>) {
  const exits = layers.flatMap((_, index) => {
    if (!thumbExits(layers, index, geometry.thumbs).size) return []
    const entry = layers.some((other, i) => i !== index && other.includes(`TO(${index})`))
    return entry ? [index] : []
  })
  return exits.length === 1 ? exits[0]! : 0
}

export function rememberBindings(choice?: LayerChoice) {
  try {
    if (choice) {
      const keys = choice.keys.filter(k => !k.thumb).map(({ slot, code, label }) => ({ slot, code, label }))
      const exits = choice.keys.filter(k => k.exit).map(k => [k.slot, k.exitLayer ?? 0])
      localStorage.setItem(key, JSON.stringify({ layer: choice.layer, keys, exits }))
    } else localStorage.removeItem(key)
    return true
  } catch { return false }
}

function decode(keys: unknown, exits: unknown = []) {
  if (!Array.isArray(keys) || keys.length !== playable.length) return
  if (!Array.isArray(exits)) return
  const targets = new Map<number, number>()
  for (const exit of exits) {
    const [slot, target] = Array.isArray(exit) ? exit : [exit, 0]
    if (!geometry.thumbs.includes(slot) || !Number.isSafeInteger(target) || target < 0) return
    targets.set(slot, target)
  }
  const bindings = new Map<number, Binding>()
  const used = new Set<string>()
  for (const [i, item] of keys.entries()) {
    if (item?.slot !== playable[i]!.slot) return
    const { slot, label, code } = item
    if (typeof code !== 'string' || typeof label !== 'string' || !label) return
    if (code && used.has(code)) return
    used.add(code)
    if (code) bindings.set(slot, { code, label })
  }
  const result = bindKeys(bindings, [...targets.keys()])
  for (const note of result) if (note.exit) note.exitLayer = targets.get(note.slot)!
  return result.some(isNote) ? result : undefined
}

export function restoreBindings(): LayerChoice | undefined {
  try {
    const saved = localStorage.getItem(key)
    if (!saved) return
    const parsed = JSON.parse(saved) as { layer?: number, keys?: unknown, exits?: unknown }
    const layer = parsed?.layer
    if (layer === undefined || !Number.isSafeInteger(layer) || layer < 0) return
    const keys = decode(parsed.keys, parsed.exits)
    if (keys) return { layer, keys }
  } catch { return undefined }
  return undefined
}
