import { it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { findPage } from '../src/music/search'
import { openSong, rememberSong, restorePart, restoreSong } from '../src/music/library'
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
  const hits = (await findPage('WoWaKa', new AbortController().signal, 0)).entries
  expect(hits.map(hit => hit.title)).toContain('Rolling Girl')
  vi.unstubAllGlobals()
})

it('combines the two catalogs without duplicating the same arrangement', async () => {
  const results = [
    { name: 'Vocaloid - Melt.mid', downloadUrl: '/uploads/108293.mid' },
    { name: 'Another version.mid', downloadUrl: '/uploads/345.mid' }
  ]
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ result: { results } })))
  const hits = (await findPage('melt', new AbortController().signal, 0)).entries
  expect(hits.map(hit => hit.title)).toEqual(['Melt', 'Another version'])
  vi.unstubAllGlobals()
})

it('fetches the requested BitMidi page without repeating first-page recommendations', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ result: { results: [], pageTotal: 3 } }))
  vi.stubGlobal('fetch', fetch)
  const hits = await findPage('Melt', new AbortController().signal, 1, ['BitMidi'])
  expect(new URL(fetch.mock.calls[0]![0]).searchParams.get('page')).toBe('1')
  expect(hits).toMatchObject({ entries: [], more: true, next: ['BitMidi'] })
  vi.unstubAllGlobals()
})

const score = {
  title: 'Boku No Sensou (TV Size)', composer: '', arrangement: 'Harp · Arranger',
  file: '/api/xivmidi/files/abcde123-0000-4321-8123-000000000001'
}

it('finds the piano pick and other arrangements even if BitMidi is offline', async () => {
  const fetch = vi.fn(async (url: string) => url.startsWith('/api/xivmidi/search')
    ? Response.json({ entries: [score], more: true }) : Response.error())
  vi.stubGlobal('fetch', fetch)
  const hits = await findPage('Boku no Sensou', new AbortController().signal, 0)
  expect(hits.entries.map(entry => entry.title)).toEqual(['Boku no Sensou', score.title])
  expect(hits.unavailable).toEqual(['BitMidi'])
  expect(hits.next).toEqual(['XIVMIDI'])
  expect(fetch).toHaveBeenCalledWith('/api/xivmidi/search?q=Boku+no+Sensou&page=1', expect.anything())
  vi.unstubAllGlobals()
})

it('requests only providers with more songs and uses their own page numbering', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ entries: [score], more: false }))
  vi.stubGlobal('fetch', fetch)
  const hits = await findPage('Melt', new AbortController().signal, 1, ['XIVMIDI'])
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith('/api/xivmidi/search?q=Melt&page=2', expect.anything())
  expect(hits.entries).toEqual([score])
  expect(hits.more).toBe(false)
  vi.unstubAllGlobals()
})

it('reports an outage instead of no matches and respects search cancellation', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError()))
  const controller = new AbortController()
  await expect(findPage('missing', controller.signal, 0)).rejects.toThrow(/connect/i)
  controller.abort()
  await expect(findPage('missing', controller.signal, 0)).rejects.toMatchObject({ name: 'AbortError' })
  vi.unstubAllGlobals()
})

it('stores validated XIVMIDI files with credits and rejects unreadable downloads', async () => {
  const data = new Uint8Array(readFileSync('public/songs/lullaby.mid')).buffer
  const fetch = vi.fn().mockResolvedValueOnce(new Response('offline')).mockResolvedValueOnce(new Response(data))
  vi.stubGlobal('fetch', fetch)
  vi.mocked(set).mockClear()
  const signal = new AbortController().signal
  await expect(openSong(score, signal)).rejects.toThrow()
  expect(set).not.toHaveBeenCalled()
  await openSong(score, signal)
  expect(set).toHaveBeenCalledWith(score.file, { ...score, data }, 'music')
  vi.unstubAllGlobals()
})

it('omits unavailable recommendations unless already in the local library', async () => {
  const fetch = vi.fn(async (url: string) => url.startsWith('/api/xivmidi/search')
    ? Response.error() : Response.json({ result: { results: [] } }))
  vi.stubGlobal('fetch', fetch)
  const signal = new AbortController().signal
  expect((await findPage('unravel', signal, 0)).entries).toEqual([])
  const cached = { ...score, title: 'unravel', composer: 'TK' }
  const result = await findPage('unravel', signal, 0, undefined, [cached])
  expect(result.entries).toContainEqual(cached)
  expect(result.unavailable).toEqual(['XIVMIDI'])
  vi.unstubAllGlobals()
})
