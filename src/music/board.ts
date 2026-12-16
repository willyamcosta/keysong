import qmk from '../../config/keyboard.json'
import rules from '../../config/instrument.json'
import overrides from '../../config/finger-overrides.json'

export type Hand = 'left' | 'right'
export type Binding = { label: string, code: string }
export type Key = {
  slot: number
  x: number
  y: number
  hand: Hand
  finger: string
  pitch: number | null
  thumb: boolean
}
export type BoundKey = Key & Binding
export type NoteKey = BoundKey & { pitch: number }

const layout = qmk.layouts.LAYOUT_split_3x5_2.layout
const matrix = qmk.matrix_pins.direct
const rows = matrix.length
const cols = matrix[0]!.length

export function buildBoard(fingers: Record<string, string> = overrides, tuning = rules): Key[] {
  return layout.map(({ x, y, matrix }) => {
    const [row, col] = matrix as [number, number]
    const slot = row * cols + col
    const right = row >= rows
    const names = right ? tuning.rightColumns : tuning.leftColumns
    const thumb = row % rows === rows - 1
    const finger = fingers[slot] ?? (thumb ? 'thumb' : names[col])
    if (!finger) throw new Error(`Missing finger for slot ${slot}`)
    const columnPitch = tuning.lowestPitch + (right ? cols + col : col) * tuning.columnStep
    const height = rows - 2 - row % rows
    const pitch = thumb ? null : columnPitch + height * tuning.rowStep
    return { slot, x, y, hand: right ? 'right' : 'left', finger, pitch, thumb }
  })
}

export const board = buildBoard()
export const slots = board.map(key => key.slot)
export const width = 1 + Math.max(...board.map(key => key.x))
export const height = 1 + Math.max(...board.map(key => key.y))

export function bindKeys(bindings: Map<number, Binding>): BoundKey[] {
  return board.map(key => ({
    ...key, code: '', label: key.thumb ? '' : '–', ...bindings.get(key.slot)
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
