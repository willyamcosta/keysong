import { get, set, values, del, createStore } from 'idb-keyval'
import type { Hands } from './arrange'
import { songSource } from './sources'
import { checkMidiSize, parseSong, type Song } from './midi'
import repertoire from '../repertoire.json'

export type Entry = { title: string, composer: string, file: string, data?: ArrayBuffer, arrangement?: string }

const store = createStore('keysong', 'music')
export const savedSongs = async () => values<Entry>(store)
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

export type ImportReport = {
  added: number
  duplicates: number
  failures: { name: string, message: string }[]
  song?: Song
}

async function readMidi(file: File) {
  checkMidiSize(file.size)
  try { return await file.arrayBuffer() }
  catch { throw new Error('Couldn’t read this file. Save it to disk, then choose Open MIDI.') }
}

async function importSong(file: File, signal: AbortSignal) {
  const data = await readMidi(file)
  signal.throwIfAborted()
  if (!crypto.subtle) throw new Error('Open keysong over HTTPS or localhost to save MIDI files.')
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  const id = Array.from(hash).join('-')
  signal.throwIfAborted()
  const previous = await get<Entry>(id, store)
  signal.throwIfAborted()
  const title = previous?.title ?? file.name.replace(/\.midi?$/i, '')
  const composer = 'My library'
  const song = parseSong(data, title, composer, id)
  if (!previous?.data) await set(id, { data, file: id, title, composer }, store)
  return { song, duplicate: !!previous?.data }
}

function importError(error: unknown) {
  if (error instanceof DOMException || error instanceof TypeError) {
    return 'Couldn’t save this MIDI. Check site storage permissions and available space.'
  }
  return error instanceof Error ? error.message : 'Couldn’t open this file.'
}

export async function importFiles(files: File[], signal: AbortSignal) {
  if (!files.length) throw new Error('No file received. Download the MIDI, then drop the saved file here or choose Open MIDI.')
  const report: ImportReport = { added: 0, duplicates: 0, failures: [] }
  for (const file of files) {
    signal.throwIfAborted()
    try {
      const { song, duplicate } = await importSong(file, signal)
      if (duplicate) report.duplicates++
      else report.added++
      if (files.length === 1) report.song = song
    } catch (error) {
      signal.throwIfAborted()
      report.failures.push({ name: file.name, message: importError(error) })
    }
  }
  return report
}
