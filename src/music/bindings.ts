import type { BoundKey, Binding } from './board'
import { importLayer, readLayout, thumbExits } from '../vial/import'

function bind(key: BoundKey, binding: Binding | undefined, destination: number | undefined): BoundKey {
  if (key.locked) return key
  const { exit, exitLayer, ...position } = key
  const next = { ...position, code: '', label: key.thumb ? '' : '–' }
  if (destination !== undefined) return { ...next, exit: true, exitLayer: destination }
  return key.thumb || !binding ? next : { ...next, ...binding }
}

export function readBindings(layout: unknown, layer: number, current: BoundKey[]) {
  const slots = current.filter(k => !k.locked).map(k => k.slot)
  const thumbs = current.filter(k => k.thumb).map(k => k.slot)
  const imported = importLayer(layout, layer, slots, thumbs)
  const destinations = thumbs.length ? imported.destinations : thumbExits(readLayout(layout).layers, layer, slots)
  const codes = new Set<string>()
  const keys = current.map(key => {
    const binding = imported.keys.get(key.slot)
    const duplicate = binding && codes.has(binding.code)
    if (binding) codes.add(binding.code)
    return bind(key, duplicate ? undefined : binding, destinations.get(key.slot))
  })
  const available = keys.filter(k => !k.thumb && !k.locked && k.code)
  if (!available.length) throw new Error('No playable keys on this layer. Try a different one.')
  return { keys, warnings: imported.warnings, count: available.length, exits: [...destinations.keys()] }
}
