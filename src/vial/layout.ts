type Cell = string | -1
const nativeMatrix = Symbol('Vial matrix')

interface Layout {
  layers: string[][]
  [nativeMatrix]?: Cell[][][]
  [key: string]: unknown
}

function parseFile(text: string): unknown {
  // Vial emits a uint64 UID. Never round it through a JavaScript number on export.
  const json = JSON as JSON & { rawJSON?: (source: string) => unknown }
  return JSON.parse(text, (_, value: unknown, context?: { source?: string }) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || Number.isSafeInteger(value)) return value
    if (!context?.source || !json.rawJSON) throw new Error('This browser cannot preserve large layout IDs.')
    return json.rawJSON(context.source)
  })
}

function isLayer(layer: unknown): layer is string[] {
  return Array.isArray(layer)
    && layer.length > 0
    && layer.every(code => typeof code === 'string')
}

function readVia(data: { layers: unknown }): Layout {
  const { layers } = data
  if (!Array.isArray(layers) || !layers.every(isLayer) || !layers.length) {
    throw new Error('Expected each layer to be a list of keycodes.')
  }
  if (layers.some(layer => layer.length !== layers[0]!.length)) {
    throw new Error('All layers must have the same matrix size.')
  }
  return { ...data, layers: layers.map(layer => [...layer]) }
}

function isMatrix(layer: unknown): layer is Cell[][] {
  return Array.isArray(layer) && layer.length > 0 && layer.every(row =>
    Array.isArray(row) && row.length > 0 && row.every(code => code === -1 || typeof code === 'string')
  )
}

function readVial({ layout, ...metadata }: { layout: unknown }): Layout {
  if (!Array.isArray(layout) || !layout.length || !layout.every(isMatrix)) {
    throw new Error('Expected a Vial matrix of rows containing keycodes or -1.')
  }
  const first = layout[0]!
  const width = first[0]!.length
  if (layout.some(layer => layer.length !== first.length || layer.some(row => row.length !== width))) {
    throw new Error('All layers must have the same matrix size.')
  }
  const layers = layout.map(layer => layer.flat().map(cell => cell === -1 ? 'KC_NO' : cell))
  return { ...metadata, layers, [nativeMatrix]: layout }
}

export function readLayout(input: unknown): Layout {
  const data = typeof input === 'string' ? parseFile(input) : input
  if (data && typeof data === 'object') {
    if ('layers' in data) return readVia(data)
    if ('layout' in data) return readVial(data)
  }
  throw new Error('Choose a VIA or Vial JSON export.')
}

type Dimensions = { matrixRows: number, matrixCols: number, slots: readonly number[] }

export function readMatrix(input: unknown, { matrixRows, matrixCols, slots }: Dimensions) {
  const data = readLayout(input)
  const rows = data[nativeMatrix]?.[0]
  if (data.layers[0]!.length !== matrixRows * matrixCols || (rows && rows.length !== matrixRows)) {
    throw new Error(`Expected a ${matrixRows} × ${matrixCols} keyboard matrix. Check the board and export.`)
  }
  getLayer(data, 0, slots)
  return data
}

export function getLayer(data: Layout, index: number, slots: readonly number[]) {
  const layer = data.layers[index]
  if (!Number.isInteger(index) || !layer) throw new Error(`No layer ${index} in this layout.`)
  const native = data[nativeMatrix]?.[index]?.flat()
  if (slots.some(slot => !Number.isInteger(slot) || !layer[slot] || native?.[slot] === -1)) {
    throw new Error('This layout does not fit the keyboard matrix.')
  }
  return layer
}

export function exportLayout(data: Layout) {
  const { [nativeMatrix]: matrix, layers, ...metadata } = data
  if (!matrix) return data
  const layout = matrix.map((layer, i) => layer.map((row, r) =>
    row.map((cell, c) => cell === -1 ? -1 : layers[i]![r * row.length + c]!)
  ))
  return { ...metadata, layout }
}

export function nativeGrid(layout: Layout) {
  const cells = layout[nativeMatrix]?.[0]
  if (!cells) return
  const omitted = cells.flat().flatMap((code, index) => code === -1 ? [index] : [])
  return { rows: cells.length, cols: cells[0]!.length, omitted }
}
