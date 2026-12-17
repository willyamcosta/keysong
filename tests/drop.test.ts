import { expect, it } from 'vitest'
import { droppedFiles } from '../src/ui/midiDrop'

const files = [new File([], 'one.mid'), new File([], 'two.midi')]
const items = files.map(file => ({ kind: 'file', getAsFile: () => file }))

it('copies all dropped files before the browser clears its drag data', () => {
  const list = [...files]
  const captured = droppedFiles({ files: list, items, types: ['Files'] })
  list.length = 0
  expect(captured).toEqual(files)
})

it('accepts file items when the browser leaves the file list empty', () => {
  const mixed = [{ kind: 'string', getAsFile: () => null }, ...items, { kind: 'file', getAsFile: () => null }]
  expect(droppedFiles({ files: [], items: mixed, types: ['Files'] })).toEqual(files)
})

it('distinguishes a drop without a file from a key swap in the keyboard editor', () => {
  const link = { files: [], items: [{ kind: 'string', getAsFile: () => null }], types: ['text/uri-list'] }
  expect(droppedFiles(link)).toEqual([])
  const swap = { ...link, types: ['application/x-keysong-slot'] }
  expect(droppedFiles(swap)).toBeUndefined()
})
