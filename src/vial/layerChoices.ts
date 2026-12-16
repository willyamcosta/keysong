import { bindingFor, tapCode } from './keycodes'

export function layerChoices(layers: string[][], slots: readonly number[]) {
  const sources: number[] = []
  const destinations: number[] = []
  for (const [i, layer] of layers.entries()) {
    if (slots.some(slot => layer[slot] && layer[slot] !== 'KC_NO')) sources.push(i)
    if (i && layer.every(code => code === 'KC_NO')) destinations.push(i)
  }
  return { sources, destinations }
}

export function entryChoices(layers: string[][], slots: readonly number[], source: number, destination: number) {
  const choices = []
  const { sources } = layerChoices(layers, slots)
  for (const i of sources) {
    if (i === source || i === destination) continue
    for (const slot of slots) {
      if (layers[i]![slot] !== 'KC_NO') continue
      const label = bindingFor(tapCode(layers[source]![slot]!))?.label
      const position = label ? `${label} (slot ${slot})` : `slot ${slot}`
      choices.push({ i, slot, position })
    }
  }
  return choices
}
