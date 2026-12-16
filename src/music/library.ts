import { get, set, values, del, createStore } from 'idb-keyval'
import type { Hands } from './arrange'
import { songSource } from './sources'
import { parseSong } from './midi'
import repertoire from '../repertoire.json'

export type Entry = { title: string, composer: string, file: string, data?: ArrayBuffer, arrangement?: string }

const store = createStore('keysong', 'music')
export const savedSongs = () => values<Entry>(store)
export const removeSong = (song: Entry) => del(song.file, store)

const lastSong = 'keysong.lastSong'
const lastPart = 'keysong.lastPart'

export function rememberSong(id: string, hands: Hands) {
  try {
    if (localStorage.getItem(lastSong) !== id) localStorage.setItem(lastSong, id)
    if (localStorage.getItem(lastPart) !== hands) localStorage.setItem(lastPart, hands)
    return true
  } catch { return false }
}

export function wasFreePlay() {
  try { return localStorage.getItem(lastSong) === '' }
  catch { return false }
}

export function restorePart(): Hands {
  try {
    const hand = localStorage.getItem(lastPart)
    if (hand === 'left' || hand === 'both' || hand === 'right' || hand === 'listen') return hand
  } catch { return 'right' }
  return 'right'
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

async function request(file: string, signal: AbortSignal) {
  const url = file.startsWith('/songs/') ? import.meta.env.BASE_URL + file.slice(1) : file
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Couldn’t load music (HTTP ${response.status}). Please try again.`)
  return response
}

export async function openSong(entry: Entry, signal: AbortSignal) {
  const data = entry.data ?? await (await request(entry.file, signal)).arrayBuffer()
  signal.throwIfAborted()
  const song = parseSong(data, entry.title, entry.composer || entry.arrangement || '', entry.file)
  if (!entry.data && songSource(entry.file)) {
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
