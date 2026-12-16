import qwerty from '../../config/keys.json'
import { bindKeys } from './board'
import { geometry } from './geometry'
import { importLayer } from '../vial/import'

export function readBindings(layout: unknown, layer: number) {
  const imported = importLayer(layout, layer, geometry.slots, geometry.thumbs)
  const keys = bindKeys(imported.keys, imported.exits)
  const codes = new Set<string>()
  for (const key of keys) {
    if (key.exit) key.exitLayer = imported.destinations.get(key.slot)!
    if (key.thumb) continue
    if (codes.has(key.code)) {
      key.code = ''
      key.label = '–'
    }
    codes.add(key.code)
  }
  const available = keys.filter(k => !k.thumb && k.code)
  if (!available.length) throw new Error('No playable keys on this layer. Try a different one.')
  return { keys, warnings: imported.warnings, count: available.length, exits: imported.exits }
}

export function defaultLayer({ slots, rows }: typeof geometry, codes: string[][]) {
  if (codes.length !== rows.length || rows.some((row, i) => row.length !== codes[i]?.length)) {
    throw new Error('Default key rows must match the physical note rows.')
  }
  const layer = Array<string>(Math.max(...slots) + 1).fill('KC_NO')
  rows.forEach((row, i) => row.forEach((key, col) => layer[key.slot] = codes[i]![col]!))
  return layer
}

export const defaults = readBindings({ layers: [defaultLayer(geometry, qwerty)] }, 0).keys
