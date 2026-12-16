import type { Binding } from '../music/board.ts'
import { bindingFor, tapCode } from './keycodes.ts'
import { getLayer, readLayout } from './layout.ts'

export { getLayer, readLayout } from './layout.ts'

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

function preview(layer: string[], base: string[], slots: number[]) {
  const keys = new Map<number, Binding>()
  const delayed: number[] = []
  const missing: number[] = []
  const transparent: number[] = []
  for (const slot of slots) {
    const code = layer[slot]!
    const inherit = layer !== base && (code === 'KC_TRNS' || code === 'KC_TRANSPARENT')
    if (inherit) transparent.push(slot)
    const raw = inherit ? base[slot]! : code
    if (/^TO\(\d+\)$/.test(raw)) continue
    const tap = tapCode(raw)
    if (raw !== tap) delayed.push(slot)
    const key = bindingFor(tap)
    if (key) keys.set(slot, key)
    else missing.push(slot)
  }
  return { keys, delayed, missing, transparent }
}

export function thumbExits(layers: string[][], index: number, thumbs: readonly number[]) {
  const destinations = new Map<number, number>()
  if (!index) return destinations
  for (const slot of thumbs) {
    const target = Number(/^TO\((\d+)\)$/.exec(layers[index]?.[slot] ?? '')?.[1])
    if (layers[target] && target !== index) destinations.set(slot, target)
  }
  return destinations
}

export function importLayer(layout: unknown, index: number, slots: readonly number[], thumbs: readonly number[] = []) {
  const data = readLayout(layout)
  const playable = slots.filter(slot => !thumbs.includes(slot))
  const layer = getLayer(data, index, playable)
  const { keys, delayed, missing, transparent } = preview(layer, data.layers[0]!, playable)
  const warnings = duplicates(keys)
  if (transparent.length) warnings.push(`Transparent keys use layer 0 at slots ${transparent.join(', ')}.`)
  if (delayed.length) warnings.push(`Tap-hold keys can lag at slots ${delayed.join(', ')}.`)
  if (missing.length) warnings.push(`No playable key at slots ${missing.join(', ')}.`)
  const destinations = thumbExits(data.layers, index, thumbs)
  return { keys, warnings, exits: [...destinations.keys()], destinations }
}
