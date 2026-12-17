import { readFileSync } from 'node:fs'
import { beforeEach, expect, it, vi } from 'vitest'
import { importFiles, savedSongs, type Entry } from '../src/music/library'
import { set, values } from 'idb-keyval'

const library = new Map<string, Entry>()
vi.mock('idb-keyval', () => ({
  createStore: () => 'music',
  get: async (id: string) => library.get(id),
  set: vi.fn(async (id: string, entry: Entry) => { library.set(id, entry) }),
  values: vi.fn(async () => [...library.values()])
}))

const signal = new AbortController().signal
beforeEach(() => library.clear())

function midi(name: string, filename = name + '.mid') {
  const bytes = readFileSync('public/songs/' + name + '.mid')
  return new File([new Uint8Array(bytes)], filename)
}

it('saves every readable MIDI even when the first file is invalid', async () => {
  const broken = new File(['no music'], 'broken.mid')
  const files = [broken, midi('lullaby'), midi('greensleeves', 'Another.MIDI')]
  const result = await importFiles(files, signal)
  expect(result).toMatchObject({ added: 2, duplicates: 0, failures: [{ name: 'broken.mid' }] })
  expect(result.failures[0]?.message).toMatch(/no readable music/i)
  expect((await savedSongs()).map(entry => entry.title)).toEqual(['lullaby', 'Another'])
})

it('reopens the saved copy without renaming or counting identical files twice', async () => {
  const original = midi('lullaby')
  const copy = midi('lullaby', 'copy.mid')
  const batch = await importFiles([original, copy], signal)
  expect(batch).toMatchObject({ added: 1, duplicates: 1, failures: [] })
  const single = await importFiles([copy], signal)
  expect(single).toMatchObject({ added: 0, duplicates: 1, song: { title: 'lullaby' } })
  expect(await savedSongs()).toMatchObject([{ title: 'lullaby', file: single.song?.id }])
})

it('explains how to open a file when the drop contains only a link', async () => {
  await expect(importFiles([], signal)).rejects.toThrow(/download.*open midi/i)
})

it('distinguishes an unreadable drop from denied library access', async () => {
  const unreadable = midi('lullaby')
  vi.spyOn(unreadable, 'arrayBuffer').mockRejectedValue(new DOMException('Unavailable', 'NotReadableError'))
  vi.mocked(set).mockRejectedValueOnce(new DOMException('No space', 'QuotaExceededError'))
  const result = await importFiles([unreadable, midi('greensleeves')], signal)
  expect(result.failures[0]?.message).toMatch(/read.*Open MIDI/)
  expect(result.failures[1]?.message).toMatch(/storage/)
  expect(await savedSongs()).toEqual([])
})

it('reports a blocked library even when opening IndexedDB throws synchronously', async () => {
  vi.mocked(values).mockImplementationOnce(() => { throw new DOMException('Blocked', 'SecurityError') })
  await expect(savedSongs()).rejects.toMatchObject({ name: 'SecurityError' })
})

it('stops processing files on cancellation without reporting them as invalid', async () => {
  const controller = new AbortController()
  const first = midi('lullaby')
  vi.spyOn(first, 'arrayBuffer').mockImplementation(async () => {
    controller.abort()
    return new ArrayBuffer(0)
  })
  await expect(importFiles([first, midi('greensleeves')], controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(await savedSongs()).toEqual([])
})

it('includes another drop while the browser is reading the first file', async () => {
  const queue = [midi('lullaby')]
  const importing = importFiles(queue, signal)
  queue.push(midi('greensleeves'))
  const report = await importing
  expect(report).toEqual({ added: 2, duplicates: 0, failures: [] })
  expect(await savedSongs()).toHaveLength(2)
})
