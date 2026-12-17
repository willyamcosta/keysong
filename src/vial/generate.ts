import { exportLayout, getLayer, readLayout } from './layout.ts'
import { bindingFor, tapCode } from './keycodes.ts'

export interface LayerOptions {
  sourceLayer: number
  musicLayer: number
  entryLayer: number
  entrySlot: number
  exitSlot: number
  overrides: Record<string, string>
}

type Matrix = { slots: number[], thumbs: number[] }

function validateSlots({ slots, thumbs }: Matrix, settings: LayerOptions) {
  const layers = [settings.sourceLayer, settings.musicLayer, settings.entryLayer]
  if (new Set(layers).size !== layers.length) {
    throw new Error('Source, entry and music layers must be distinct.')
  }
  const { entrySlot, exitSlot, overrides } = settings
  if (!slots.includes(entrySlot) || !slots.includes(exitSlot)) {
    throw new Error('The entry and exit must be physical keys.')
  }
  if (thumbs.length && !thumbs.includes(exitSlot)) throw new Error('Choose a thumb key to exit.')
  for (const key of Object.keys(overrides)) {
    const slot = Number(key)
    if (slot === exitSlot) throw new Error('Cannot override the exit key.')
    if (String(slot) !== key || !slots.includes(slot) || thumbs.includes(slot)) {
      throw new Error(`Cannot override slot ${key}. Choose a physical key other than a thumb.`)
    }
  }
}

function plainCode(code: string, slot: number, seen: Map<string, number>) {
  const key = bindingFor(code)
  if (!key) throw new Error(`Override slot ${slot} (${code}) with a plain keycode.`)
  const first = seen.get(key.code)
  if (first !== undefined) {
    throw new Error(`Duplicate ${key.label} at slots ${first} and ${slot}. Override one of them.`)
  }
  seen.set(key.code, slot)
  return code
}

export function generateLayout(input: unknown, matrix: Matrix, settings: LayerOptions) {
  const { entryLayer, entrySlot, musicLayer, sourceLayer, exitSlot, overrides } = settings
  validateSlots(matrix, settings)
  const { slots, thumbs } = matrix
  const layout = readLayout(input)
  const source = getLayer(layout, sourceLayer, slots)
  const entry = getLayer(layout, entryLayer, slots)
  const music = getLayer(layout, musicLayer, slots)
  if (entry[entrySlot] !== 'KC_NO') throw new Error(`Entry slot ${entrySlot} is in use.`)
  if (music.some(code => code !== 'KC_NO')) throw new Error(`Layer ${musicLayer} is in use.`)
  const seen = new Map<string, number>()
  for (const slot of slots) {
    if (thumbs.includes(slot) && slot !== exitSlot) continue
    const code = overrides[slot] ?? tapCode(source[slot]!)
    music[slot] = slot === exitSlot ? `TO(${sourceLayer})` : plainCode(code, slot, seen)
  }
  entry[entrySlot] = `TO(${musicLayer})`
  return exportLayout(layout)
}
