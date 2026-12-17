type Fields = Record<string, unknown>

export function fields(value: unknown): Fields {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Fields
  return {}
}

function coordinate(value: unknown, positive = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || (positive && value <= 0)) {
    throw new Error('Check the key positions, widths and heights in this matrix.')
  }
  return value
}

export function dimensions(rows: unknown, cols: unknown) {
  if (typeof rows !== 'number' || typeof cols !== 'number' || !Number.isSafeInteger(rows) ||
    !Number.isSafeInteger(cols) || rows < 1 || cols < 1 || rows * cols > 4096) {
    throw new Error('Choose a matrix with 1 to 4096 cells and whole rows and columns.')
  }
  return { matrixRows: rows, matrixCols: cols }
}

export function rectangle(item: Fields) {
  const x = coordinate(item.x)
  const y = coordinate(item.y)
  const w = coordinate(item.w ?? 1, true)
  const h = coordinate(item.h ?? 1, true)
  if (x < 0 || y < 0 || x + w > 4096 || y + h > 4096) throw new Error('Invalid key position in this matrix.')
  return { x, y, w, h }
}

function matrixPosition(input: unknown) {
  const item = fields(input)
  const [row, col] = Array.isArray(item.matrix) ? item.matrix : []
  if (!Number.isSafeInteger(row) || !Number.isSafeInteger(col) || row < 0 || col < 0) {
    throw new Error('Each physical key needs a valid matrix row and column.')
  }
  const { hand, finger, label, thumb } = item
  return { ...rectangle(item), hand, finger, label, thumb, row: Number(row), col: Number(col) }
}

function length(value: unknown) {
  if (!Array.isArray(value)) return undefined
  return value.length
}

function size(data: Fields, keys: ReturnType<typeof matrixPosition>[]) {
  const pins = fields(data.matrix_pins)
  const matrix = fields(data.matrix_size ?? data.matrix)
  const direct = Array.isArray(pins.direct) ? pins.direct : []
  const usedRows = Math.max(...keys.map(key => key.row)) + 1
  const usedCols = Math.max(...keys.map(key => key.col)) + 1
  const pinRows = length(pins.rows) ?? direct.length
  // Split QMK boards may declare the pins for just one controller.
  const halves = fields(data.split).enabled === true ? 2 : 1
  const rows = matrix.rows ?? Math.max(pinRows * halves, usedRows)
  return dimensions(rows, matrix.cols ?? length(pins.cols) ?? length(direct[0]) ?? usedCols)
}

type Cursor = { x: number, y: number, w: number, h: number, decal: boolean }

function adjust(cursor: Cursor, item: Fields) {
  cursor.x += coordinate(item.x ?? 0)
  cursor.y += coordinate(item.y ?? 0)
  cursor.w = coordinate(item.w ?? 1, true)
  cursor.h = coordinate(item.h ?? 1, true)
  cursor.decal = item.d === true
}

function viaCap(cursor: Cursor, text: string) {
  const { x, y, w, h, decal } = cursor
  Object.assign(cursor, { x: x + w, w: 1, h: 1, decal: false })
  const lines = text.split('\n')
  // VIA stores "group,option" on legend line four. Draw the default physical variant.
  const option = lines[3]?.trim().match(/^\d+\s*,\s*(\d+)$/)
  if (decal || (option && Number(option[1]) !== 0)) return
  const pair = lines[0]?.trim()
  if (!pair || !/^\d+\s*,\s*\d+$/.test(pair)) throw new Error('Missing VIA matrix row,column pair.')
  return { x, y, w, h, matrix: pair.split(',').map(Number) }
}

function viaPositions(rows: unknown[]) {
  const keys = []
  const cursor = { x: 0, y: 0, w: 1, h: 1, decal: false }
  for (const row of rows) {
    if (!Array.isArray(row)) continue
    cursor.x = 0
    for (const item of row) {
      if (typeof item !== 'string') adjust(cursor, fields(item))
      else {
        const key = viaCap(cursor, item)
        if (key) keys.push(key)
      }
    }
    cursor.y++
  }
  return keys
}

export function matrixLayouts(data: unknown): string[] {
  const layouts = fields(fields(data).layouts)
  if (Array.isArray(layouts.keymap)) return ['keymap']
  return Object.keys(layouts).filter(name => Array.isArray(fields(layouts[name]).layout))
}

export function readGeometry(data: Fields, name: string) {
  const layouts = fields(data.layouts)
  if (!Object.hasOwn(layouts, name)) throw new Error('Choose a physical layout from a keyboard definition.')
  const variant = layouts[name]
  const entries = Array.isArray(variant) && name === 'keymap' ? viaPositions(variant) : fields(variant).layout
  if (!Array.isArray(entries) || !entries.length || entries.length > 4096) throw new Error('Check the layout key count.')
  const positions = entries.map(matrixPosition)
  const shape = size(data, positions)
  const keys = positions.map(({ row, col, ...key }) => {
    if (row >= shape.matrixRows || col >= shape.matrixCols) throw new Error('Key outside the declared matrix.')
    return { ...key, slot: row * shape.matrixCols + col }
  })
  if (new Set(keys.map(key => key.slot)).size < keys.length) throw new Error('Duplicate matrix slot in this layout.')
  return { ...shape, keys }
}
