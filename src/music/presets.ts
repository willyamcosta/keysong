import { matrixBoards, order } from '../../config/keyboards.json'
import overrides from '../../config/finger-overrides.json'
import { importMatrix, type BoardMatrix } from './matrixImport'
import { layouts, sections } from '../../config/standard-keyboards.json'
import { columns, labels, locked } from '../../config/standard-keys.json'
import { instrumentByCode } from './matrixKeys'
import { type BoundKey, type Hand } from './board'

type Standard = keyof typeof layouts
export type PresetId = keyof typeof matrixBoards | Standard
export type Preset = { id: PresetId, name: string, short: string, keys: BoundKey[], matrix?: BoardMatrix }

type Position = { x: number, y: number }
type Placement = Position & { w: number, h: number, lane: number }
type Cap = { code: string, w?: number, h?: number }
type Row = Position & { keys: (string | Cap)[], w?: number, h?: number }
const blocks: Record<string, Row[]> = sections
const legends: Record<string, string> = labels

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
    code: reserved ? '' : code, label, pitch: reserved ? null : instrumentByCode.get(code)?.pitch ?? null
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

const definitions = import.meta.glob('../../config/keyboard*.json', { eager: true, import: 'default' })
const fingerRulesByBoard: Record<string, Record<string, string>> = overrides

function loadPreset(id: string): Preset {
  if (Object.hasOwn(layouts, id)) return standard(id as Standard)
  if (!Object.hasOwn(matrixBoards, id)) throw new Error('Unknown keyboard in config: ' + id)
  const board = id as keyof typeof matrixBoards
  const { name, short, definition, layout, thumbs } = matrixBoards[board]
  const fingers = fingerRulesByBoard[board] ?? {}
  const { keys, matrix } = importMatrix(definitions['../../config/' + definition], layout, { thumbs, fingers })
  return { id: board, name, short, keys, matrix }
}

export const presets = order.map(loadPreset)
export const initialPreset = presets[0]!

export function presetFor(id: PresetId): Preset {
  const preset = presets.find(item => item.id === id)
  if (!preset) throw new Error(`Unknown keyboard preset ${id}.`)
  return preset
}
