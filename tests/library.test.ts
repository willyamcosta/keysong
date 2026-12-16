import { it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { openSong } from '../src/music/library'
import { set } from 'idb-keyval'

vi.mock('idb-keyval', () => ({ createStore: () => 'music', set: vi.fn() }))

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
