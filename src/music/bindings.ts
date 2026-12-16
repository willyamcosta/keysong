import qwerty from '../../config/keys.json'
import { bindKeys, board, slots } from './board'
import { importLayer } from '../vial/import'

const thumbs = board.filter(k => k.thumb).map(k => k.slot)

export function readBindings(layout: unknown, layer: number) {
  const imported = importLayer(layout, layer, slots, thumbs)
  const keys = bindKeys(imported.keys)
  const codes = new Set<string>()
  for (const key of keys) {
    if (key.thumb) continue
    if (codes.has(key.code)) key.code = ''
    codes.add(key.code)
  }
  const available = keys.filter(k => !k.thumb && k.code)
  if (!available.length) throw new Error('No playable keys on this layer. Try a different one.')
  return { keys, warnings: imported.warnings, count: available.length }
}

function defaultKeys() {
  const layer = Array<string>(Math.max(...slots) + 1).fill('KC_NO')
  const codes = qwerty.flat()
  board.filter(k => !k.thumb).forEach((key, i) => layer[key.slot] = codes[i]!)
  return readBindings({ layers: [layer] }, 0).keys
}

export const defaults = defaultKeys()
