import { get, set, values, del, createStore } from 'idb-keyval'
import { parseSong, type Song } from './midi'
import repertoire from '../repertoire.json'
import { searchOrigin } from '../../config/practice.json'

export type Entry = { title: string, composer: string, file: string, data?: ArrayBuffer }
type Result = { name: string, downloadUrl: string }

const store = createStore('keysong', 'music')
export const savedSongs = () => values<Entry>(store)
export const removeSong = (song: Entry) => del(song.file, store)

const lastSong = 'keysong.lastSong'

export function rememberSong(song: Song) {
  try { localStorage.setItem(lastSong, song.id) }
  catch { /* Storage is optional for local practice. */ }
}

export async function restoreSong() {
  try {
    const id = localStorage.getItem(lastSong)
    if (!id) return
    const bundled = repertoire.find(entry => entry.file === id)
    const saved = bundled ? undefined : await get<Entry>(id, store)
    const entry = saved?.data ? saved : bundled
    return entry ? await openSong(entry, new AbortController().signal) : undefined
  } catch { return undefined }
}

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
    title: hit.name.replace(/\.midi?$/i, ''), composer: 'From BitMidi', file: searchOrigin + hit.downloadUrl
  }))
}

export async function openSong(entry: Entry, signal: AbortSignal) {
  const data = entry.data ?? await (await request(entry.file, signal)).arrayBuffer()
  signal.throwIfAborted()
  const song = parseSong(data, entry.title, entry.composer, entry.file)
  if (!entry.data && entry.file.startsWith(searchOrigin + '/uploads/')) {
    await set(entry.file, { ...entry, data }, store)
  }
  return song
}

export async function importSong(file: File, signal: AbortSignal) {
  const data = await file.arrayBuffer()
  const title = file.name.replace(/\.midi?$/i, '')
  const composer = 'My library'
  signal.throwIfAborted()
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  const id = Array.from(hash).join('-')
  signal.throwIfAborted()
  const song = parseSong(data, title, composer, id)
  await set(id, { data, file: id, title, composer }, store)
  return song
}
