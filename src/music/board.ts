export type Hand = 'left' | 'right'
export type Binding = { label: string, code: string }
export type Key = {
  slot: number
  x: number
  y: number
  w?: number
  h?: number
  lane?: number
  locked?: boolean
  hand: Hand
  finger: string
  pitch: number | null
  thumb: boolean
}
export type BoundKey = Key & Binding & { exit?: boolean, exitLayer?: number }
export type NoteKey = BoundKey & { pitch: number }

export function boardSize(keys: readonly Key[]) {
  const width = Math.max(...keys.map(key => key.x + (key.w ?? 1)))
  const height = Math.max(...keys.map(key => key.y + (key.h ?? 1)))
  return { width, height }
}

export function keyCenter(key: Key) {
  return key.x + (key.w ?? 1) / 2
}

export function isNote(key: BoundKey): key is NoteKey {
  if (!key.code || key.exit || key.thumb || key.locked) return false
  return key.pitch !== null
}

export function pitchName(pitch: number) {
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return names[pitch % 12]! + (Math.floor(pitch / 12) - 1)
}
