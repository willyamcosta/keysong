import { boardFor, type KeyboardChoice } from './layoutCodec'
import { gridBoard } from './matrixImport'
import { nativeGrid, readMatrix, type readLayout } from '../vial/layout'

type Data = ReturnType<typeof readLayout>

export function matchingBoards(data: Data, choices: KeyboardChoice[]) {
  return choices.filter(choice => {
    const matrix = boardFor(choice).matrix
    if (!matrix) return false
    try { return !!readMatrix(data, matrix) }
    catch { return false }
  })
}

export function matrixGrid(data: Data, columns?: number) {
  const shape = nativeGrid(data)
  if (shape) return gridBoard(shape.rows, shape.cols, shape.omitted)
  if (!columns) return
  const count = data.layers[0]!.length
  if (count % columns) throw new Error(`Choose a column count that divides the ${count} slots evenly.`)
  return gridBoard(count / columns, columns)
}
