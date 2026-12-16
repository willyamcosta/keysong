import rules from '../../config/instrument.json'
import overrides from '../../config/finger-overrides.json'
import { geometry, type Hand } from './geometry'

export type { Hand }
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

export function buildBoard(fingers: Record<string, string> = overrides, tuning = rules, layout = geometry): Key[] {
  const columns = [...tuning.leftColumns, ...tuning.rightColumns]
  const notes = layout.rows.flatMap((row, index) => row.map((key, col) => {
    const finger = fingers[key.slot] ?? columns[col]
    if (!finger) throw new Error(`Missing finger for slot ${key.slot}`)
    const height = layout.rows.length - 1 - index
    const pitch = tuning.lowestPitch + col * tuning.columnStep + height * tuning.rowStep
    return { ...key, finger, pitch, thumb: false }
  }))
  const thumbs = layout.thumbKeys.map(key => ({
    ...key, finger: fingers[key.slot] ?? 'thumb', pitch: null, thumb: true
  }))
  return [...notes, ...thumbs]
}

export const board = buildBoard()
export const { slots } = geometry
export function boardSize(keys: readonly Key[]) {
  const width = Math.max(...keys.map(key => key.x + (key.w ?? 1)))
  const height = Math.max(...keys.map(key => key.y + (key.h ?? 1)))
  return { width, height }
}

export const { width, height } = boardSize(board)

export function keyCenter(key: Key) {
  return key.x + (key.w ?? 1) / 2
}

export function bindKeys(bindings: Map<number, Binding>, exits: number[] = []): BoundKey[] {
  return board.map(key => ({
    ...key, code: '', label: key.thumb ? '' : '–', ...bindings.get(key.slot),
    exit: key.thumb && exits.includes(key.slot)
  }))
}

export function isNote(key: BoundKey): key is NoteKey {
  if (!key.code) return false
  return key.pitch !== null
}

export function pitchName(pitch: number) {
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return names[pitch % 12]! + (Math.floor(pitch / 12) - 1)
}
