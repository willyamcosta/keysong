import { audio } from '../audio/config'
import { speedOptions, volume } from '../../config/practice.json'
import type { View } from '../stage/Stage'
import type { Hands } from './arrange'
import { rememberSong } from './library'
import type { Song } from './midi'
import type { Player } from './player'
import type { Grade, Session } from './session'

const preferences = 'keysong.practice'
const progress = (id: string) => 'keysong.progress.' + id
const roles = ['left', 'right', 'split', 'mute', 'app']
const grades: Grade[] = ['', 'Perfect', 'Early', 'Late', 'Missed', 'Wrong key']

function read(key: string): Record<string, unknown> {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch { /* Ignore damaged preferences or disabled browser storage. */ }
  return {}
}

function write(key: string, value: object) {
  try {
    const data = JSON.stringify(value)
    if (localStorage.getItem(key) !== data) localStorage.setItem(key, data)
    return true
  } catch { return false }
}

export function restoreVolume() {
  const { audible } = read(preferences)
  if (typeof audible === 'number' && audible > 0 && audible <= 1) return audible
  return volume
}

function saveProgress(player: Player) {
  const { song, session, hands, roles, programs } = player
  if (!song.id) return true
  const { time, index, score, next, mode } = session
  const played = next?.targets.filter(t => session.played.has(t)).map(t => t.key.code)
  return write(progress(song.id), {
    time: Math.max(time, 0), roles, programs, duration: song.duration,
    // A complete chord advances Learn immediately, before the clock moves off the beat.
    completedBy: mode === 'learn' && session.chords[index - 1]?.time === time ? hands : undefined,
    timed: mode === 'timed' ? { index, score, hands, played, next: next?.time } : undefined
  })
}

function restoreScore(session: Session, hands: Hands, saved: unknown) {
  if (session.mode !== 'timed' || !saved || typeof saved !== 'object') return
  const data = saved as Record<string, unknown>
  if (data.hands !== hands || typeof data.index !== 'number' || !Number.isSafeInteger(data.index)) return
  if (data.index < 0 || data.index > session.chords.length) return
  const next = session.chords[data.index]
  if (data.next !== next?.time || !validScore(data.score)) return
  session.index = data.index
  session.score = data.score
  for (const note of next?.targets ?? []) {
    if (Array.isArray(data.played) && data.played.includes(note.key.code)) session.played.add(note)
  }
}

function validScore(value: unknown): value is Session['score'] {
  if (!value || typeof value !== 'object') return false
  const { hits, count, points, grade } = value as Session['score']
  return [hits, count, points].every(n => Number.isSafeInteger(n) && n >= 0)
    && hits <= count && points <= hits * 100 && grades.includes(grade)
}

function validProgram(program: unknown) {
  if (program === 'drums') return true
  return typeof program === 'number' && Number.isInteger(program) && program >= 0 && program < 128
}

function resumeSong(player: Player) {
  const { song } = player
  if (!song.id) return
  const stored = read(progress(song.id))
  if (stored.duration !== song.duration) return
  const { roles: parts, programs, time, timed } = stored
  if (!Array.isArray(parts) || parts.length !== song.parts.length || !parts.every(r => roles.includes(r))) return
  if (!Array.isArray(programs) || programs.length !== song.parts.length || !programs.every(validProgram)) return
  player.configure({ roles: parts, programs })
  if (typeof time !== 'number' || !Number.isFinite(time) || time < 0 || time > song.duration) return
  player.seek(time)
  const { session, hands } = player
  if (session.mode === 'learn' && stored.completedBy === hands && session.next?.time === time) session.index++
  restoreScore(session, hands, timed)
}

export function openPractice(player: Player, song: Song, hands: Hands) {
  saveProgress(player)
  player.select(song, hands)
  resumeSong(player)
}

export function restorePractice(player: Player): View {
  const settings = read(preferences)
  const { view, voice, speed, mode, sustain, volume } = settings
  if (typeof volume === 'number' && volume >= 0 && volume <= 1) player.setVolume(volume)
  if (typeof sustain === 'boolean' && sustain !== player.sustain) player.toggleSustain()
  if (typeof speed === 'number' && speedOptions.includes(speed)) player.setSpeed(speed)
  const sound = voice === 'midi' || voice === 'piano' ||
    (typeof voice === 'number' && audio.soundfont.programs.includes(voice))
  const practice = mode === 'timed' || mode === 'learn' || mode === 'free' || mode === 'tap'
  player.configure({ voice: sound ? voice : player.voice, mode: practice && player.song.id ? mode : player.mode })
  resumeSong(player)
  return view === 'staff' || view === 'keyboard' ? view : 'falling'
}

function checkpoint(player: Player, view: View, audible: number) {
  const { song, hands, mode, volume, sustain, voice, session } = player
  const selection = rememberSong(song.id, hands)
  const settings = write(preferences, { mode, view, volume, audible, sustain, voice, speed: session.speed })
  return saveProgress(player) && settings && selection
}

export function watchPractice(player: Player, view: View, report?: (saved: boolean) => void) {
  let audible = player.volume || restoreVolume()
  let savedAt = 0
  let pending = false
  function flush() {
    pending = false
    savedAt = Math.floor(player.session.time)
    const saved = checkpoint(player, view, audible)
    report?.(saved)
  }
  const unsubscribe = player.subscribe(() => {
    const { session } = player
    audible = player.volume || audible
    const playing = session.running && !session.waiting && session.mode !== 'tap'
    if (pending || (playing && Math.floor(session.time) === savedAt)) return
    pending = true
    queueMicrotask(() => { if (pending) flush() })
  })
  return watchPage(flush, unsubscribe)
}

function watchPage(flush: () => void, unsubscribe: () => void) {
  flush()
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', flush)
  return () => {
    unsubscribe()
    window.removeEventListener('pagehide', flush)
    document.removeEventListener('visibilitychange', flush)
    flush()
  }
}
