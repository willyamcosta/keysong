import { Midi, type Track } from '@tonejs/midi'
import type { Hand } from './board'
import config from '../../config/practice.json'

export type Role = Hand | 'split' | 'app' | 'mute'
export type Part = { name: string, program: number, drums: boolean, role: Role }
export type Tone = { time: number, duration: number, pitch: number, velocity: number, track: number }
export type Song = {
  id: string
  title: string
  composer: string
  bpm: number
  parts: Part[]
  notes: Tone[]
  duration: number
}

function register(track: Track) {
  const total = track.notes.reduce((sum, note) => sum + note.midi, 0)
  return total / track.notes.length
}

function assignParts(tracks: Track[]): Part[] {
  const melodic = tracks.filter(t => !t.instrument.percussion)
    .sort((a, b) => b.notes.length - a.notes.length).slice(0, 2)
  melodic.sort((a, b) => register(b) - register(a))
  return tracks.map((track, index) => ({
    name: track.name.replace(/:.*$/, '').trim() || `Track ${index + 1}`,
    program: track.instrument.number,
    drums: track.instrument.percussion,
    role: track === melodic[0] ? (melodic.length === 1 ? 'split' : 'right') : track === melodic[1] ? 'left' : 'app'
  }))
}

export function checkMidiSize(bytes: number) {
  const limit = config.maxFileBytes
  if (bytes > limit) throw new Error(`Choose a smaller MIDI file (up to ${limit / 1024 ** 2} MB).`)
}

function readTracks(data: ArrayBuffer) {
  checkMidiSize(data.byteLength)
  try {
    const midi = new Midi(data)
    const tracks = midi.tracks.filter(track => track.notes.length)
    if (!tracks.length || !midi.header.ppq) throw new Error()
    return { tracks, bpm: Math.round(midi.header.tempos[0]?.bpm ?? 120) }
  } catch {
    throw new Error('No readable music found. Choose a standard .mid or .midi file.')
  }
}

export function parseSong(data: ArrayBuffer, title: string, composer: string, id = title): Song {
  const { tracks, bpm } = readTracks(data)
  const notes = tracks.flatMap((part, track) => part.notes.map(note => ({
    time: note.time, duration: note.duration, pitch: note.midi, velocity: note.velocity, track
  }))).sort((a, b) => a.time - b.time)
  const start = notes[0]!.time
  for (const note of notes) note.time -= start
  const duration = notes.reduce((end, note) => Math.max(end, note.time + note.duration), 0)
  if (!Number.isFinite(duration) || !duration) throw new Error('This MIDI has no playable duration.')
  return { id, title, composer, bpm, parts: assignParts(tracks), notes, duration }
}
