import { matrixBoards, order } from '../../config/keyboards.json'
import { geometry } from './geometry'
import { layouts, sections } from '../../config/standard-keyboards.json'
import { columns, labels, locked } from '../../config/standard-keys.json'
import { defaults } from './bindings'
import { isNote, type BoundKey, type Hand } from './board'

type Standard = keyof typeof layouts
export type PresetId = keyof typeof matrixBoards | Standard
export type Preset = { id: PresetId, name: string, short: string, keys: BoundKey[], matrix?: typeof geometry }

type Position = { x: number, y: number }
type Placement = Position & { w: number, h: number, lane: number }
type Cap = { code: string, w?: number, h?: number }
type Row = Position & { keys: (string | Cap)[], w?: number, h?: number }
const blocks: Record<string, Row[]> = sections
const legends: Record<string, string> = labels
const pitches = new Map(defaults.filter(isNote).map(key => [key.code, key.pitch]))

function fingerRules() {
  const rules = new Map<string, { hand: Hand, finger: string, lane?: number }>()
  for (const { codes, hand, ...column } of columns) {
    if (hand !== 'left' && hand !== 'right') throw new Error('Invalid keyboard hand.')
    for (const code of codes) {
      if (rules.has(code)) throw new Error(`Duplicate keyboard column for ${code}.`)
      rules.set(code, { hand, ...column })
    }
  }
  return rules
}

const rules = fingerRules()

function makeKey(code: string, slot: number, placement: Placement): BoundKey {
  const rule = rules.get(code)
  if (!rule) throw new Error(`Missing finger for ${code}.`)
  const reserved = locked.includes(code)
  const label = legends[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'N')
  return {
    ...placement, ...rule, slot, thumb: false, locked: reserved,
    code: reserved ? '' : code, label, pitch: reserved ? null : pitches.get(code) ?? null
  }
}

function addRow(keys: BoundKey[], section: Position & { laneOffset?: number }, row: Row) {
  let x = section.x + row.x
  const y = section.y + row.y
  for (const cap of row.keys) {
    const item = typeof cap === 'string' ? { code: cap } : cap
    const w = item.w ?? row.w ?? 1
    const h = item.h ?? row.h ?? 1
    const lane = x + (section.laneOffset ?? 0)
    keys.push(makeKey(item.code, keys.length, { x, y, w, h, lane }))
    x += w
  }
}

function standard(id: Standard): Preset {
  const layout = layouts[id]
  const keys: BoundKey[] = []
  for (const section of layout.sections) {
    const rows = blocks[section.name]
    if (!rows) throw new Error(`Missing keyboard section ${section.name}.`)
    for (const row of rows) addRow(keys, section, row)
  }
  return { id, name: layout.name, short: layout.short, keys }
}

function loadPreset(id: string): Preset {
  if (Object.hasOwn(layouts, id)) return standard(id as Standard)
  if (!Object.hasOwn(matrixBoards, id)) throw new Error('Unknown keyboard in config: ' + id)
  const board = id as keyof typeof matrixBoards
  return { id: board, ...matrixBoards[board], keys: defaults, matrix: geometry }
}

export const presets = order.map(loadPreset)
export const initialPreset = presets[0]!
export const matrixPreset = presets.find(p => p.matrix)!

export function presetFor(id: PresetId): Preset {
  const preset = presets.find(item => item.id === id)
  if (!preset) throw new Error(`Unknown keyboard preset ${id}.`)
  return preset
}
