import type { BoundKey } from './board'
import { locked } from '../../config/standard-keys.json'
import { dimensions, fields, matrixLayouts, readGeometry, rectangle } from './matrixGeometry'
import { matrixFingers, matrixKeys, matrixPitches } from './matrixKeys'

export { matrixLayouts }
export type BoardMatrix = {
  matrixRows: number
  matrixCols: number
  slots: number[]
  thumbs: number[]
  exitSlot: number
}
export type ImportedBoard = { name: string, matrix: BoardMatrix, keys: BoundKey[] }

function board(name: string, keys: BoundKey[], matrixRows: number, matrixCols: number) {
  const positions = new Set(keys.map(key => [key.x, key.y].join(',')))
  if (positions.size !== keys.length) throw new Error('Two switches occupy the same physical position.')
  const slots = keys.map(key => key.slot)
  const thumbs = keys.filter(key => key.thumb).map(key => key.slot)
  const matrix = { matrixRows, matrixCols, slots, thumbs, exitSlot: thumbs[0] ?? -1 }
  return { name, keys, matrix }
}

type Mapping = { thumbs?: number[], fingers?: Record<string, string> }
type Positions = ReturnType<typeof readGeometry>['keys']

function configure(keys: Positions, { thumbs, fingers }: Mapping) {
  const slots = new Set(keys.map(key => key.slot))
  if (thumbs && (new Set(thumbs).size !== thumbs.length || thumbs.some(slot => !slots.has(slot)))) {
    throw new Error('Missing or repeated thumb position.')
  }
  return keys.map(key => {
    const finger = fingers?.[key.slot] ?? key.finger
    const thumb = thumbs?.includes(key.slot) ?? key.thumb
    return { ...key, finger, thumb }
  })
}

export function importMatrix(data: unknown, layout?: string, mapping: Mapping = {}): ImportedBoard {
  const source = fields(data)
  const variant = layout ?? matrixLayouts(data)[0]
  if (!variant) throw new Error('Choose a QMK keyboard definition or VIA matrix with a physical layout.')
  const { keys, matrixRows, matrixCols } = readGeometry(source, variant)
  const title = source.keyboard_name ?? source.name
  const name = typeof title === 'string' && title.trim() ? title.trim() : variant
  return board(name.slice(0, 64).trim(), matrixKeys(configure(keys, mapping)), matrixRows, matrixCols)
}

export function gridBoard(rows: number, cols: number, omitted: number[] = []): ImportedBoard {
  dimensions(rows, cols)
  const cells = rows * cols
  if (omitted.some(slot => !Number.isSafeInteger(slot) || slot < 0 || slot >= cells)) {
    throw new Error('A missing switch is outside the matrix.')
  }
  const holes = new Set(omitted)
  const layout = []
  for (let slot = 0; slot < cells; slot++) {
    const x = slot % cols
    const y = Math.floor(slot / cols)
    if (!holes.has(slot)) layout.push({ x, y, matrix: [y, x] })
  }
  const name = `Grid ${rows} × ${cols}`
  return importMatrix({ name, matrix_size: { rows, cols }, layouts: { grid: { layout } } })
}

function savedKey(value: unknown): BoundKey {
  const item = fields(value)
  const { slot, hand, finger, thumb, code, label, pitch } = item
  if (typeof slot !== 'number' || !Number.isSafeInteger(slot) || (hand !== 'left' && hand !== 'right') ||
    typeof finger !== 'string' || !matrixFingers.has(finger) || typeof thumb !== 'boolean') {
    throw new Error('Invalid switch or finger in the saved matrix.')
  }
  if (typeof code !== 'string' || code.length > 48 || locked.includes(code) ||
    typeof label !== 'string' || label.length > 24 || (code && !label) ||
    (pitch !== null && (typeof pitch !== 'number' || !matrixPitches.has(pitch))) ||
    (thumb && (code || pitch !== null))) throw new Error('Invalid key assignment in the saved matrix.')
  return { ...rectangle(item), slot, hand, finger, thumb, code, label, pitch }
}

function matches(value: unknown, expected: number[]) {
  return Array.isArray(value) && value.length === expected.length &&
    expected.every((slot, i) => value[i] === slot)
}

function checkKeys(keys: BoundKey[], cells: number) {
  const pitched = keys.filter(k => k.pitch !== null)
  const bound = keys.filter(k => k.code)
  if (keys.some(key => key.slot < 0 || key.slot >= cells) || !pitched.some(k => k.code) ||
    new Set(keys.map(k => k.slot)).size !== keys.length ||
    new Set(pitched.map(k => k.pitch)).size !== pitched.length ||
    new Set(bound.map(k => k.code)).size !== bound.length) throw new Error('Check the saved matrix assignments.')
}

export function validateBoard(data: unknown): ImportedBoard {
  const { name, matrix, keys } = fields(data)
  const stored = fields(matrix)
  const { matrixRows, matrixCols } = dimensions(stored.matrixRows, stored.matrixCols)
  const cells = matrixRows * matrixCols
  if (typeof name !== 'string' || !name.trim() || name.length > 64 || !Array.isArray(keys) || keys.length > cells) {
    throw new Error('Invalid saved keyboard definition.')
  }
  const result = board(name.trim(), keys.map(savedKey), matrixRows, matrixCols)
  checkKeys(result.keys, cells)
  if (!matches(stored.slots, result.matrix.slots) || !matches(stored.thumbs, result.matrix.thumbs) ||
    stored.exitSlot !== result.matrix.exitSlot) throw new Error('The saved matrix does not match its keys.')
  return result
}
