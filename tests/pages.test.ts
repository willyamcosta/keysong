import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('MODE', 'pages')
  vi.stubEnv('BASE_URL', '/music/')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('loads bundled music and the sampler from the site subdirectory while preserving song IDs', async () => {
  const { openSong } = await import('../src/music/library')
  const { audio } = await import('../src/audio/config')
  const fetch = vi.fn().mockResolvedValue(new Response(readFileSync('public/songs/lullaby.mid')))
  vi.stubGlobal('fetch', fetch)
  const entry = { file: '/songs/lullaby.mid', title: 'Lullaby', composer: 'Brahms' }
  const song = await openSong(entry, new AbortController().signal)
  expect(fetch).toHaveBeenCalledWith('/music/songs/lullaby.mid', expect.anything())
  expect(song.id).toBe(entry.file)
  expect(audio.piano.baseUrl).toBe('/music/audio/grand')
  expect(audio.drums.baseUrl).toBe('/music/audio/drums')
})

it('offers the featured arrangement on static hosts without requesting a missing API', async () => {
  const { findPage } = await import('../src/music/search')
  const fetch = vi.fn().mockResolvedValue(Response.json({ result: { results: [] } }))
  vi.stubGlobal('fetch', fetch)
  const results = await findPage('Boku no Sensou', new AbortController().signal, 0)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/bitmidi\.com\//), expect.anything())
  expect(results.entries[0]?.title).toBe('Boku no Sensou')
  expect(results.unavailable).toEqual([])
})

it('links to a provider download only for a known score path and keeps search terms intact', async () => {
  const { manualDownload, externalSearch } = await import('../src/music/staticSite')
  const path = '/files/9ddd9793-78c4-46e4-8f16-31c27adedf87'
  expect(manualDownload('/api/xivmidi' + path)).toBe('https://xivmidi.com/downloads' + path)
  expect(manualDownload('/songs/lullaby.mid')).toBeUndefined()
  expect(manualDownload('https://bitmidi.com/uploads/1234.mid')).toBeUndefined()
  expect(new URL(externalSearch('A & B')).searchParams.get('q')).toBe('A & B')
})
