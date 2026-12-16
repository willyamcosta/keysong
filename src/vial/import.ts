import type { Binding } from '../music/board.ts'
import { bindingFor, tapCode } from './keycodes.ts'

interface Layout {
  layers: string[][]
  [key: string]: unknown
}

function isLayer(layer: unknown): layer is string[] {
  return Array.isArray(layer)
    && layer.length > 0
    && layer.every(code => typeof code === 'string')
}

export function readLayout(layout: unknown): Layout {
  if (!layout || typeof layout !== 'object' || !('layers' in layout)) {
    throw new Error('Choose a VIA or Vial JSON layout with a layers array.')
  }
  const { layers } = layout
  if (!Array.isArray(layers) || !layers.every(isLayer) || !layers.length) {
    throw new Error('Expected each layer to be a list of keycodes.')
  }
  if (layers.some(layer => layer.length !== layers[0]!.length)) {
    throw new Error('All layers must have the same matrix size.')
  }
  return { ...layout, layers }
}

export function getLayer(layout: Layout, index: number, slots: readonly number[]) {
  const layer = layout.layers[index]
  if (!Number.isInteger(index) || !layer) throw new Error(`No layer ${index} in this layout.`)
  if (slots.some(slot => !Number.isInteger(slot) || !layer[slot])) {
    throw new Error('This layout does not fit the keyboard matrix.')
  }
  return layer
}

function duplicates(keys: Map<number, Binding>) {
  const seen = new Map<string, number>()
  const warnings: string[] = []
  for (const [slot, { code, label }] of keys) {
    const first = seen.get(code)
    if (first === undefined) seen.set(code, slot)
    else warnings.push(`Duplicate ${label} at slots ${first} and ${slot}.`)
  }
  return warnings
}

export function importLayer(layout: unknown, index: number, slots: readonly number[], thumbs: readonly number[] = []) {
  const layer = getLayer(readLayout(layout), index, slots)
  const keys = new Map<number, Binding>()
  const delayed: number[] = []
  const missing: number[] = []
  for (const slot of slots) {
    const raw = layer[slot]!
    if (thumbs.includes(slot) && raw === 'KC_NO') continue
    if (/^TO\(\d+\)$/.test(raw)) continue
    const tap = tapCode(raw)
    if (raw !== tap) delayed.push(slot)
    const key = bindingFor(tap)
    if (key) keys.set(slot, key)
    else missing.push(slot)
  }
  const warnings = duplicates(keys)
  if (delayed.length) warnings.push(`Tap-hold keys can lag at slots ${delayed.join(', ')}.`)
  if (missing.length) warnings.push(`No playable key at slots ${missing.join(', ')}.`)
  return { keys, warnings }
}
