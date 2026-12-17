import { isNote } from './board'
import { presets } from './presets'
import { thumbExits, type readLayout } from '../vial/import'
import { decode, encode, layoutId, type KeyboardChoice, type LayoutId, type Stored, type UserId } from './layoutCodec'

export { copyLayout, exportLayoutFile, importLayoutFile, layoutId } from './layoutCodec'
export type { KeyboardChoice, LayerChoice, LayoutId, Profile } from './layoutCodec'

const key = 'keysong.bindings'
type Entry = Stored & { history?: Stored[] }
type Library = { active?: LayoutId, profiles: Partial<Record<LayoutId, Entry>> }
type Edit = { history?: KeyboardChoice[], remove?: UserId }

export function suggestedLayer({ layers }: ReturnType<typeof readLayout>, exitsAt: readonly number[]) {
  const exits = layers.flatMap((_, index) => {
    if (!thumbExits(layers, index, exitsAt).size) return []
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
      if (Array.isArray(data?.keys)) {
        const matches = presets.filter(board => decode(board.id, data))
        const id = matches.length === 1 ? matches[0]!.id : undefined
        if (id) return { active: id, profiles: { [id]: data } }
      }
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

export function rememberBindings(choice?: KeyboardChoice, edit: Edit | false = {}) {
  try {
    if (!choice) return write({ profiles: {} })
    if (!choice.keys.some(isNote)) return false
    const id = layoutId(choice)
    const data = library()
    if (!edit) {
      delete data.profiles[id]
      if (data.active === id) delete data.active
    } else {
      if (edit.remove) delete data.profiles[edit.remove]
      const history = edit.history?.map(encode) ?? data.profiles[id]?.history ?? []
      data.profiles[id] = { ...encode(choice), history }
      data.active = id
    }
    return write(data)
  } catch { return false }
}

export function restoreHistory(id: LayoutId) {
  try {
    const history = library().profiles[id]?.history
    if (!Array.isArray(history)) return []
    return history.flatMap(item => decode(id, item) ?? [])
  } catch { return [] }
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
