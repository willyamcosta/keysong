import { it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { findPage, findSongs, openSong, rememberSong, restorePart, restoreSong } from '../src/music/library'
import { set, get } from 'idb-keyval'

vi.mock('idb-keyval', () => ({ createStore: () => 'music', set: vi.fn(), get: vi.fn() }))

it('distinguishes different sources with the same title', async () => {
  const data = new Uint8Array(readFileSync('public/songs/lullaby.mid')).buffer
  const entry = { data, title: 'Lullaby', composer: 'My library', file: 'one' }
  const signal = new AbortController().signal
  const song = await openSong(entry, signal)
  const other = await openSong({ ...entry, file: 'two' }, signal)
  expect(other.id).not.toEqual(song.id)
})

it('validates a remote MIDI before saving a local copy', async () => {
  const data = new Uint8Array(readFileSync('public/songs/lullaby.mid')).buffer
  const entry = { title: 'A song', composer: 'From BitMidi', file: 'https://bitmidi.com/uploads/1.mid' }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(data)))
  await openSong(entry, new AbortController().signal)
  expect(set).toHaveBeenCalledWith(entry.file, { ...entry, data }, 'music')
  vi.unstubAllGlobals()
})

it('reopens the last chosen song locally without fetching an arbitrary stored URL', async () => {
  const data = new Uint8Array(readFileSync('public/songs/lullaby.mid')).buffer
  const entry = { title: 'Chosen', composer: '', file: 'saved', data }
  const getItem = vi.fn().mockReturnValue('saved')
  vi.stubGlobal('localStorage', { getItem })
  vi.stubGlobal('fetch', vi.fn())
  vi.mocked(get).mockResolvedValueOnce(entry)
  expect((await restoreSong())?.title).toBe('Chosen')
  getItem.mockReturnValue('https://example.invalid/unknown.mid')
  expect(await restoreSong()).toBeUndefined()
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
})

it('remembers practice hands and listen-only sessions', () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: values.get.bind(values), setItem: values.set.bind(values) })
  rememberSong('song', 'left')
  expect(restorePart()).toBe('left')
  rememberSong('song', 'listen')
  expect(restorePart()).toBe('listen')
  vi.unstubAllGlobals()
})

it('finds curated artists even when BitMidi only lists a genre or title', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ result: { results: [] } })))
  const hits = await findSongs('WoWaKa', new AbortController().signal)
  expect(hits.map(hit => hit.title)).toContain('Rolling Girl')
  vi.unstubAllGlobals()
})

it('combines the two catalogs without duplicating the same arrangement', async () => {
  const results = [
    { name: 'Vocaloid - Melt.mid', downloadUrl: '/uploads/108293.mid' },
    { name: 'Another version.mid', downloadUrl: '/uploads/345.mid' }
  ]
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ result: { results } })))
  const hits = await findSongs('melt', new AbortController().signal)
  expect(hits.map(hit => hit.title)).toEqual(['Melt', 'Another version'])
  vi.unstubAllGlobals()
})

it('fetches the requested BitMidi page without repeating first-page recommendations', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ result: { results: [], pageTotal: 3 } }))
  vi.stubGlobal('fetch', fetch)
  const hits = await findPage('Melt', new AbortController().signal, 1)
  expect(new URL(fetch.mock.calls[0]![0]).searchParams.get('page')).toBe('1')
  expect(hits).toEqual({ entries: [], more: true })
  vi.unstubAllGlobals()
})
