import { expect, it } from 'vitest'
import { arrange } from '../src/music/arrange'
import { board, buildBoard } from '../src/music/board'

const keys = board.map(k => ({ ...k, label: String(k.slot), code: String(k.slot) }))
const note = (pitch: number, time = 0, track = 0) => ({ pitch, time, track, velocity: .7, duration: 1 })

it('folds octaves without changing what any key plays', () => {
  const { chords } = arrange([note(84), note(60, 1)], ['right'], 'both', keys)
  expect(chords.map(c => c.targets[0]!.key.slot)).toEqual([34, 30])
  expect(chords.map(c => c.targets[0]!.pitch)).toEqual([72, 60])
})

it('avoids finger collisions by using a spare octave or accompaniment', () => {
  const tones = [note(51), note(52), note(54), note(57), note(66, 0, 1)]
  const { chords, assisted } = arrange(tones, ['left', 'right'], 'both', keys)
  expect(assisted).toBe(1)
  expect(chords[0]!.targets.map(t => t.pitch)).toEqual([51, 54, 45, 66])
  expect(chords[0]!.backing.map(t => t.pitch)).toEqual([52])
})

it('respects finger overrides even for a held note crossing the next beat', () => {
  const changed = buildBoard({ 11: 'pinky' }).map(k => ({ ...keys.find(b => b.slot === k.slot)!, ...k }))
  const { chords } = arrange([note(45), note(48, .2)], ['left'], 'left', changed)
  expect(chords[0]!.targets[0]!.duration).toBe(.2)
})

it('leaves other hands to the app and drops muted notes', () => {
  const notes = [note(52), note(68, 0, 1), note(45, 0, 2), note(88, 0, 3)]
  const { chords } = arrange(notes, ['left', 'right', 'mute', 'app'], 'right', keys)
  expect(chords[0]!.backing.map(t => t.pitch)).toEqual([52, 88])
  expect(chords[0]!.targets.map(t => t.pitch)).toEqual([68])
})

it('splits a single piano part across the configured boundary and shows the unplayed hand', () => {
  const notes = [note(40), note(64)]
  const both = arrange(notes, ['split'], 'both', keys)
  expect(both.chords[0]!.targets.map(t => t.key.hand)).toEqual(['left', 'right'])
  const left = arrange(notes, ['split'], 'left', keys)
  expect(left.chords[0]!.backing[0]!.pitch).toBe(64)
  expect(left.chords[0]!.ghosts[0]!.key.hand).toBe('right')
  const listen = arrange(notes, ['split'], 'listen', keys)
  expect(listen.chords[0]!.ghosts).toHaveLength(2)
  expect(listen.chords[0]!.targets).toHaveLength(0)
})

it('ignores inactive keyboard positions when splitting a piano part', () => {
  const inactive = { ...keys[0]!, pitch: null, hand: 'right' as const }
  const result = arrange([note(48)], ['split'], 'both', [...keys, inactive])
  expect(result.chords[0]!.targets[0]!.key.hand).toBe('left')
})

it('follows the physical hand of a moved note without reassigning nearby pitches', () => {
  const moved = keys.map(key => key.pitch === 48 ? { ...key, hand: 'right' as const } : key)
  const result = arrange([note(48), note(51, 1)], ['split'], 'both', moved)
  expect(result.chords.map(chord => chord.targets[0]?.key.hand)).toEqual(['right', 'left'])
})
