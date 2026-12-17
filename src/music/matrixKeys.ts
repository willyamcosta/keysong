import instrument from '../../config/instrument.json'
import rows from '../../config/keys.json'
import { locked } from '../../config/standard-keys.json'
import { bindingFor } from '../vial/keycodes'
import type { Binding, BoundKey, Hand } from './board'
import type { readGeometry } from './matrixGeometry'

type Switch = ReturnType<typeof readGeometry>['keys'][number]
const fingers = [...instrument.leftColumns, ...instrument.rightColumns]
const leftCount = instrument.leftColumns.length
const notes = rows.map((row, index) => row.map((code, col) => {
  const binding = bindingFor(code)
  if (!binding) throw new Error('Unknown note binding in the keyboard configuration.')
  const pitch = instrument.lowestPitch + col * instrument.columnStep + (rows.length - index - 1) * instrument.rowStep
  return { ...binding, pitch }
}))
const byCode = new Map(notes.flat().map(note => [note.code, note]))
export { byCode as instrumentByCode }
export const matrixPitches = new Set(notes.flat().map(note => note.pitch))
export const matrixFingers = new Set([...fingers, 'thumb'])

function labelBinding(input: unknown): Binding | undefined {
  if (typeof input !== 'string') return
  const raw = input.trim().toUpperCase()
  const note = notes.flat().find(n => n.label === raw || n.code === input)
  const binding = note ?? bindingFor(raw.startsWith('KC_') ? raw : 'KC_' + raw)
  if (binding && !locked.includes(binding.code)) return binding
  return undefined
}

function inferredThumbs(keys: Switch[]) {
  const bottom = Math.max(...keys.map(key => key.y))
  const last = keys.filter(key => key.y > bottom - .65)
  const above = keys.filter(key => key.y <= bottom - .65)
  const top = Math.min(...above.map(key => key.y))
  const broad = above.filter(key => key.y < top + 1)
  const sparse = above.length >= broad.length * 2 && last.length * 2 <= broad.length
  return new Set(keys.filter(k => k.thumb === true || k.finger === 'thumb' ||
    (k.thumb === undefined && sparse && last.includes(k))).map(k => k.slot))
}

function grouped(keys: Switch[], axis: 'x' | 'y') {
  const groups = new Map<number, Switch[]>()
  for (const key of keys) {
    const group = groups.get(key[axis]) ?? []
    if (!group.length) groups.set(key[axis], group)
    group.push(key)
  }
  const other = axis === 'x' ? 'y' : 'x'
  return [...groups.values()].sort((a, b) => a[0]![axis] - b[0]![axis])
    .map(group => group.sort((a, b) => a[other] - b[other]))
}

function physicalRows(keys: Switch[]) {
  const horizontal = grouped(keys, 'y')
  const columns = grouped(keys, 'x')
  const depth = Math.max(...columns.map(column => column.length))
  if (horizontal.length <= depth + 1 || depth < 2) return horizontal
  return Array.from({ length: depth }, (_, i) => columns.flatMap(column => column[i] ?? []))
}

function firstColumn(row: Switch[]) {
  const extra = row.length - fingers.length
  if (extra <= 0) return 0
  const start = row.findIndex(key => key.w === 1)
  return start > 0 ? Math.min(extra, start) : Math.floor(extra / 2)
}

function physicalColumn(index: number, count: number) {
  const split = Math.ceil(count / 2)
  if (count >= fingers.length) return Math.min(fingers.length - 1, Math.max(0, index))
  return index < split ? index : index - split + leftCount
}

type Placement = { column: number, note: typeof notes[number][number] | undefined }

function rowColumns(keys: Switch[], groups: Switch[][]) {
  const axes = [...new Set(keys.map(k => k.x))].sort((a, b) => a - b)
  const aligned = keys.every(k => k.w === 1) && axes.length === Math.max(...groups.map(row => row.length))
  if (!aligned) return
  return new Map(axes.map((x, index) => [x, index]))
}

function placements(keys: Switch[]) {
  const result = new Map<number, Placement>()
  const groups = physicalRows(keys)
  const axes = rowColumns(keys, groups)
  const extra = Math.max(0, groups.length - rows.length)
  const start = extra && (extra > 1 || groups.at(-1)?.some(k => k.w > 2)) ? extra - 1 : extra
  groups.forEach((row, i) => {
    const count = axes?.size ?? row.length
    const offset = axes ? Math.max(0, Math.floor((count - fingers.length) / 2)) : firstColumn(row)
    row.forEach((key, index) => {
      const local = (axes?.get(key.x) ?? index) - offset
      const column = physicalColumn(local, count)
      const note = local < 0 || local >= fingers.length ? undefined : notes[i - start]?.[column]
      result.set(key.slot, { column, note })
    })
  })
  return result
}

function assignments(keys: Switch[], positions: Map<number, Placement>) {
  const result = new Map<number, Binding>()
  const used = new Set<string>()
  function assign(key: Switch, binding?: Binding) {
    if (!binding || used.has(binding.code) || result.has(key.slot)) return
    result.set(key.slot, binding)
    used.add(binding.code)
  }
  for (const key of keys) assign(key, labelBinding(key.label))
  for (const key of keys) assign(key, positions.get(key.slot)?.note)
  for (const key of keys) {
    if (!positions.get(key.slot)?.note || result.has(key.slot)) continue
    assign(key, notes.flat().find(note => !used.has(note.code)))
  }
  return result
}

function finger(key: Switch, col: number, thumb: boolean) {
  const side: Hand = col < leftCount ? 'left' : 'right'
  const hand: Hand = key.hand === 'right' || key.hand === 'left' ? key.hand : side
  const override = typeof key.finger === 'string' && matrixFingers.has(key.finger) ? key.finger : undefined
  return { hand, finger: thumb ? 'thumb' : override ?? fingers[col]! }
}

function assignedPitches(assigned: Map<number, Binding>, positions: Map<number, Placement>) {
  const pitches = new Map<number, number>()
  for (const [slot, binding] of assigned) {
    const note = byCode.get(binding.code)
    if (note) pitches.set(slot, note.pitch)
  }
  const used = new Set(pitches.values())
  for (const [slot, { note }] of positions) {
    if (!note || pitches.has(slot) || !assigned.has(slot) || used.has(note.pitch)) continue
    pitches.set(slot, note.pitch)
    used.add(note.pitch)
  }
  return pitches
}

export function matrixKeys(keys: Switch[]): BoundKey[] {
  const thumbs = inferredThumbs(keys)
  const body = keys.filter(key => !thumbs.has(key.slot))
  const positions = placements(body)
  const assigned = assignments(body, positions)
  const pitches = assignedPitches(assigned, positions)
  const middle = Math.max(...keys.map(key => key.x + key.w)) / 2
  const mapped = keys.map(key => {
    const { slot, x, y, w, h } = key
    const thumb = thumbs.has(slot)
    const col = positions.get(slot)?.column ?? (x < middle ? 0 : leftCount)
    const { code, label } = assigned.get(slot) ?? { code: '', label: thumb ? '' : '–' }
    const pitch = pitches.get(slot) ?? null
    return { slot, x, y, w, h, ...finger(key, col, thumb), thumb, code, label, pitch }
  })
  if (!mapped.some(k => k.pitch !== null)) throw new Error('No available note keys in this matrix.')
  return mapped
}
