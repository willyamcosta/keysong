import { set, values, del, createStore } from 'idb-keyval'
import { parseSong } from './midi'
import { searchOrigin } from '../../config/practice.json'

export type Entry = { title: string, composer: string, file: string, data?: ArrayBuffer }
type Result = { name: string, downloadUrl: string }

const store = createStore('keysong', 'music')
export const savedSongs = () => values<Entry>(store)
export const removeSong = (song: Entry) => del(song.file, store)

async function request(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Couldn’t load music (HTTP ${response.status}). Please try again.`)
  return response
}

export async function findSongs(query: string, signal: AbortSignal): Promise<Entry[]> {
  const url = new URL('/api/midi/search', searchOrigin)
  url.search = new URLSearchParams({ q: query, page: '0' }).toString()
  const response = await request(url.href, signal)
  const { result } = await response.json() as { result: { results: Result[] } }
  return result.results.filter(hit => hit.downloadUrl.startsWith('/uploads/')).map(hit => ({
    title: hit.name.replace(/\.midi?$/i, ''), composer: 'BitMidi', file: searchOrigin + hit.downloadUrl
  }))
}

export async function openSong(entry: Entry, signal: AbortSignal) {
  const data = entry.data ?? await (await request(entry.file, signal)).arrayBuffer()
  signal.throwIfAborted()
  return parseSong(data, entry.title, entry.composer)
}

export async function importSong(file: File, signal: AbortSignal) {
  const data = await file.arrayBuffer()
  const title = file.name.replace(/\.midi?$/i, '')
  const composer = 'My library'
  const song = parseSong(data, title, composer)
  signal.throwIfAborted()
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  const id = Array.from(hash).join('-')
  signal.throwIfAborted()
  await set(id, { data, file: id, title, composer }, store)
  return song
}
