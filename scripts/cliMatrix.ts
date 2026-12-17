import { readFileSync } from 'node:fs'
import { dimensions, fields, matrixLayouts, readGeometry } from '../src/music/matrixGeometry.ts'

type Definition = ReturnType<typeof fields>
type Options = Partial<Record<'matrix' | 'preset' | 'layout' | 'thumbs', string>>

function readDefinition(path: string | URL) {
  return fields(JSON.parse(readFileSync(path, 'utf8')))
}

function thumbSlots(input: unknown, slots: number[], marked: number[]) {
  const thumbs = input ?? marked
  if (!Array.isArray(thumbs) || new Set(thumbs).size !== thumbs.length ||
    thumbs.some(slot => !slots.includes(slot)) || marked.some(slot => !thumbs.includes(slot))) {
    throw new Error('Thumb slots must be distinct physical keys and include all marked thumbs.')
  }
  return thumbs as number[]
}

function definitionMatrix(data: Definition, variant?: string, supplied?: unknown) {
  const variants = matrixLayouts(data)
  if (!variants.length) throw new Error('Choose a QMK or VIA definition or a custom keysong layout export.')
  if (!variant && variants.length > 1) throw new Error('Choose --layout from ' + variants.join(', ') + '.')
  const { keys, matrixRows, matrixCols } = readGeometry(data, variant ?? variants[0]!)
  const slots = keys.map(key => key.slot)
  const marked = keys.filter(key => key.thumb === true || key.finger === 'thumb').map(key => key.slot)
  const thumbs = thumbSlots(supplied, slots, marked)
  return { matrixRows, matrixCols, slots, thumbs }
}

function configuredMatrix(id: string) {
  const catalog = new URL('../config/keyboards.json', import.meta.url)
  const boards = fields(readDefinition(catalog).matrixBoards)
  const { definition, layout, thumbs } = fields(boards[id])
  if (typeof definition !== 'string' || typeof layout !== 'string') {
    throw new Error('Choose a matrix preset from ' + Object.keys(boards).join(', ') + '.')
  }
  const data = readDefinition(new URL(definition, catalog))
  return definitionMatrix(data, layout, thumbs)
}

function storedSlot(value: unknown, cells: number) {
  const { slot, thumb } = fields(value)
  if (typeof slot !== 'number' || !Number.isInteger(slot) || slot < 0 || slot >= cells || typeof thumb !== 'boolean') {
    throw new Error('Invalid switch in the saved matrix.')
  }
  return { slot, thumb }
}

function savedMatrix(data: Definition) {
  const { matrix, keys } = fields(data.board)
  const stored = fields(matrix)
  const shape = dimensions(stored.matrixRows, stored.matrixCols)
  const cells = shape.matrixRows * shape.matrixCols
  if (!Array.isArray(keys) || !keys.length || keys.length > cells) throw new Error('Invalid saved matrix.')
  const switches = keys.map(key => storedSlot(key, cells))
  const slots = switches.map(key => key.slot)
  const thumbs = switches.filter(key => key.thumb).map(key => key.slot)
  if (new Set(slots).size !== slots.length || JSON.stringify(stored.slots) !== JSON.stringify(slots) ||
    JSON.stringify(stored.thumbs) !== JSON.stringify(thumbs) || stored.exitSlot !== (thumbs[0] ?? -1)) {
    throw new Error('The saved matrix does not match its keys.')
  }
  return { ...shape, slots, thumbs }
}

function parseThumbs(value?: string) {
  if (value === undefined) return
  if (!/^\d+(,\d+)*$/.test(value)) throw new Error('Use --thumbs=slot,slot with physical slot numbers.')
  return value.split(',').map(Number)
}

export function selectMatrix({ matrix, preset, layout, thumbs }: Options) {
  if (!!matrix === !!preset) throw new Error('Choose exactly one of --matrix=path or --preset=id.')
  const data = matrix ? readDefinition(matrix) : undefined
  if (data && data.format !== 'keysong-1') return definitionMatrix(data, layout, parseThumbs(thumbs))
  if (layout !== undefined || thumbs !== undefined) {
    throw new Error('Use --layout and --thumbs only with a QMK or VIA definition.')
  }
  if (data) return savedMatrix(data)
  return configuredMatrix(preset!)
}
