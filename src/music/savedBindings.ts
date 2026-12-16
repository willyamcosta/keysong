import { matrixPreset } from './presets'
import { geometry } from './geometry'
import { thumbExits, type readLayout } from '../vial/import'
import { decode, encode, layoutId, type KeyboardChoice, type LayerChoice, type LayoutId, type Stored, type UserId } from './layoutCodec'

export { copyLayout, exportLayoutFile, importLayoutFile, layoutId } from './layoutCodec'
export type { KeyboardChoice, LayerChoice, LayoutId, Profile } from './layoutCodec'

const key = 'keysong.bindings'
type Library = { active?: LayoutId, profiles: Partial<Record<LayoutId, Stored>> }

export function suggestedLayer({ layers }: ReturnType<typeof readLayout>) {
  const exits = layers.flatMap((_, index) => {
    if (!thumbExits(layers, index, geometry.thumbs).size) return []
    const entry = layers.some((other, i) => i !== index && other.includes(`TO(${index})`))
    return entry ? [index] : []
  })
  return exits.length === 1 ? exits[0]! : 0
}

function library(): Library {
  const saved = localStorage.getItem(key)
  if (saved) {
    try {
      const data = JSON.parse(saved)
      if (Array.isArray(data?.keys)) return { active: matrixPreset.id, profiles: { [matrixPreset.id]: data } }
      if (data?.profiles && typeof data.profiles === 'object' && !Array.isArray(data.profiles)) return data
    } catch { /* A new save can replace corrupt data. */ }
  }
  return { profiles: {} }
}

function write(data: Library) {
  if (Object.keys(data.profiles).length) localStorage.setItem(key, JSON.stringify(data))
  else localStorage.removeItem(key)
  return true
}

export function rememberBindings(input?: KeyboardChoice | LayerChoice, remember = true, remove?: UserId) {
  try {
    if (!input) return write({ profiles: {} })
    const choice = 'preset' in input ? input : { ...input, preset: matrixPreset.id }
    const id = layoutId(choice)
    const data = library()
    if (remove) delete data.profiles[remove]
    if (remember) {
      data.profiles[id] = encode(choice)
      data.active = id
    } else {
      delete data.profiles[id]
      if (data.active === id) delete data.active
    }
    return write(data)
  } catch { return false }
}

export function restoreBindings(id?: LayoutId): KeyboardChoice | undefined {
  try {
    const data = library()
    const target = id ?? data.active
    if (!target || typeof target !== 'string') return
    const stored = data.profiles[target]
    if (stored) return decode(target, stored)
  } catch { return undefined }
  return undefined
}

export function savedLayouts(): KeyboardChoice[] {
  try {
    return Object.entries(library().profiles).flatMap(([id, saved]) => {
      const choice = saved && decode(id, saved)
      return choice?.profile ? [choice] : []
    })
  } catch { return [] }
}
