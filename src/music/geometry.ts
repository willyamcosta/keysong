import keyboard from '../../config/keyboard.json' with { type: 'json' }
import rules from '../../config/instrument.json' with { type: 'json' }

type Switch = { x: number, y: number, matrix: number[] }
type Keyboard = {
  layouts: Record<string, { layout: Switch[] }>
  matrix_size?: { cols: number, rows?: number }
  matrix_pins?: { cols?: unknown[], direct?: unknown[][] }
}
type Profile = Pick<typeof rules, 'layout' | 'leftThumbs' | 'rightThumbs' | 'leftColumns' | 'rightColumns'>
type PhysicalKey = { x: number, y: number, slot: number }
export type Hand = 'left' | 'right'

function matrixWidth(qmk: Keyboard) {
  const width = qmk.matrix_size?.cols ?? qmk.matrix_pins?.cols?.length ?? qmk.matrix_pins?.direct?.[0]?.length
  if (!width || !Number.isInteger(width) || width < 1) throw new Error('Missing QMK matrix width.')
  return width
}

function switches(qmk: Keyboard, name: string, width: number) {
  const layout = qmk.layouts[name]?.layout
  if (!layout?.length) throw new Error(`Missing QMK layout ${name}.`)
  const keys = new Map<number, PhysicalKey>()
  for (const { x, y, matrix } of layout) {
    const [row, col] = matrix
    if (row === undefined || col === undefined || !Number.isInteger(row) || !Number.isInteger(col) ||
      row < 0 || row >= (qmk.matrix_size?.rows ?? Infinity) || col < 0 || col >= width) {
      throw new Error(`Invalid QMK matrix position ${matrix}.`)
    }
    const slot = row * width + col
    if (keys.has(slot)) throw new Error(`Duplicate QMK slot ${slot}.`)
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Missing coordinates for slot ${slot}.`)
    keys.set(slot, { slot, x, y })
  }
  return keys
}

function takeThumbs(keys: Map<number, PhysicalKey>, slots: number[], hand: Hand) {
  return slots.map(slot => {
    const key = keys.get(slot)
    if (!key) throw new Error(`Missing or repeated thumb slot ${slot}.`)
    keys.delete(slot)
    return { ...key, hand }
  }).sort((a, b) => a.x - b.x)
}

function noteRows(keys: PhysicalKey[], profile: Profile) {
  const left = profile.leftColumns.length
  const right = profile.rightColumns.length
  const axes = [...new Set(keys.map(k => k.x))].sort((a, b) => a - b)
  if (!left || !right || axes.length !== left + right) throw new Error('Finger columns must match the QMK note columns.')
  const columns = axes.map(x => keys.filter(k => k.x === x).sort((a, b) => a.y - b.y))
  const rows = columns[0]!.length
  if (columns.some(column => column.length !== rows)) throw new Error('Note columns must have the same number of rows.')
  return Array.from({ length: rows }, (_, row) => columns.map((column, index) => {
    const hand: Hand = index < left ? 'left' : 'right'
    return { ...column[row]!, hand }
  }))
}

export function mapGeometry(qmk: Keyboard, profile: Profile) {
  const matrixCols = matrixWidth(qmk)
  const keys = switches(qmk, profile.layout, matrixCols)
  const matrixRows = qmk.matrix_size?.rows ?? Math.ceil((Math.max(...keys.keys()) + 1) / matrixCols)
  const left = takeThumbs(keys, profile.leftThumbs, 'left')
  const right = takeThumbs(keys, profile.rightThumbs, 'right')
  if (!left[0]) throw new Error('Choose a left thumb for exiting the music layer.')
  const rows = noteRows([...keys.values()], profile)
  const thumbKeys = [...left, ...right]
  const thumbs = thumbKeys.map(k => k.slot)
  const slots = [...rows.flat().map(k => k.slot), ...thumbs]
  const symmetric = profile.leftColumns.length === profile.rightColumns.length && left.length === right.length
  const description = symmetric ? `Split ${rows.length}×${profile.leftColumns.length} + ${left.length}` : `Split · ${slots.length} keys`
  return { rows, thumbKeys, slots, thumbs, matrixRows, matrixCols, exitSlot: left[0].slot, description }
}

export const geometry = mapGeometry(keyboard, rules)
