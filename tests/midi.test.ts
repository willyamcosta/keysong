import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import repertoire from '../src/repertoire.json'
import { parseSong } from '../src/music/midi'

it.each(repertoire)('reads both hands of $title from the edition', entry => {
  const bytes = new Uint8Array(readFileSync('public' + entry.file))
  const song = parseSong(bytes.buffer, entry.title, entry.composer)
  expect(song.duration).toBeGreaterThan(30)
  expect(song.parts.map(p => p.role).sort()).toEqual(['left', 'right'])
  expect(song.notes[0]?.time).toBe(0)
})

it('rejects non-MIDI files before they reach the library', () => {
  expect(() => parseSong(new ArrayBuffer(20), 'Bad', '')).toThrow(/readable music/)
})
