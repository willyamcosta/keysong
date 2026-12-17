import type { KeyboardChoice, LayerState } from './layoutCodec'

export function layersOf(choice: KeyboardChoice) {
  const { layer, keys, title, others = [] } = choice
  const current: LayerState = { layer, keys, ...(title && { title }) }
  return [current, ...others].sort((a, b) => (a.layer ?? -1) - (b.layer ?? -1))
}

export function activateLayer(choice: KeyboardChoice, next: LayerState): KeyboardChoice {
  const all = layersOf(choice)
  const others = all.filter(item => item.layer !== next.layer)
  const { title: previous, others: rest, ...base } = choice
  const title = next.title ?? all.find(item => item.layer === next.layer)?.title
  return { ...base, ...next, ...(title && { title }), ...(others.length && { others }) }
}

export function renameLayer(choice: KeyboardChoice, index: number | null, title: string): KeyboardChoice {
  const name = title.trim()
  if (!name || name.length > 64) throw new Error('Choose a layer name up to 64 characters.')
  if (choice.layer === index) return { ...choice, title: name }
  const others = choice.others?.map(item => item.layer === index ? { ...item, title: name } : item)
  return others ? { ...choice, others } : choice
}

export function removeLayer(choice: KeyboardChoice, index: number): KeyboardChoice {
  const layers = layersOf(choice).filter(item => item.layer !== index)
  if (!layers.length) return choice
  const active = layers.find(item => item.layer === choice.layer) ?? layers[0]!
  const { others, title, ...base } = choice
  const rest = layers.filter(item => item !== active)
  return { ...base, ...active, ...(rest.length && { others: rest }) }
}
