import { labels, locked } from '../../config/standard-keys.json'
import { defaults } from './bindings'
import { isNote, type Binding, type BoundKey } from './board'

const legends: Record<string, string> = labels
export const pitches = defaults.filter(isNote).map(k => k.pitch).sort((a, b) => a - b)

export function editable(key: BoundKey) {
  return !key.thumb && !key.locked
}

function target(keys: BoundKey[], slot: number) {
  return keys.find(k => k.slot === slot && editable(k))
}

export function moveNote(keys: BoundKey[], from: number, to: number) {
  const first = target(keys, from)
  const second = target(keys, to)
  if (!first || !second || first.pitch === second.pitch) return keys
  return keys.map(key => {
    if (key === first) return { ...key, pitch: second.pitch }
    if (key === second) return { ...key, pitch: first.pitch }
    return key
  })
}

export function assignNote(keys: BoundKey[], slot: number, pitch: number | null) {
  const position = target(keys, slot)
  if (!position || position.pitch === pitch) return keys
  if (pitch !== null && !pitches.includes(pitch)) return keys
  const source = pitch === null ? undefined : keys.find(k => k.pitch === pitch)
  if (source) return moveNote(keys, slot, source.slot)
  return keys.map(key => key === position ? { ...key, pitch } : key)
}

export function bindInput(keys: BoundKey[], slot: number, { code, label }: Binding) {
  const position = target(keys, slot)
  if (!position || !code || locked.includes(code)) return keys
  if (position.code === code && position.label === label) return keys
  return keys.map(key => {
    if (key === position) return { ...key, code, label }
    if (key.code === code) return { ...key, code: position.code, label: position.label }
    return key
  })
}

export function captureKey({ code, key }: Pick<KeyboardEvent, 'code' | 'key'>): Binding | undefined {
  if (!code || code === 'Unidentified' || locked.includes(code)) return
  if (code === 'Space') return { code, label: 'Space' }
  if (/^Numpad\d$/.test(code)) return { code, label: code.replace('Numpad', 'N') }
  const label = code.startsWith('Numpad') || key.length !== 1 ? legends[code] : key.toUpperCase()
  if (label) return { code, label }
  return undefined
}
