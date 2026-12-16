import { expect, it } from 'vitest'
import { defaults } from '../src/music/bindings'
import { isNote } from '../src/music/board'
import { assignNote, bindInput, captureKey, moveNote } from '../src/music/remap'

const first = defaults[0]!
const second = defaults[1]!
const extra = { ...first, code: 'Digit1', label: '1', pitch: null, slot: 42 }
const keys = [...defaults, extra]

it('moves a pitch to a spare key without changing the source preset', () => {
  const moved = moveNote(keys, first.slot, extra.slot)
  expect(moved[0]).toEqual({ ...first, pitch: null })
  expect(moved.at(-1)).toEqual({ ...extra, pitch: first.pitch })
  expect(moved.filter(isNote)).toHaveLength(30)
  expect(keys[0]!.pitch).not.toBeNull()
})

it('swaps occupied pitches while leaving each position’s finger in place', () => {
  const changed = assignNote(keys, first.slot, second.pitch)
  expect(changed[0]).toEqual({ ...first, pitch: second.pitch })
  expect(changed[1]).toEqual({ ...second, pitch: first.pitch })
  expect(assignNote(changed, first.slot, null).filter(isNote)).toHaveLength(29)
})

it('learns the code sent by a switch, exchanging conflicting bindings without losing notes', () => {
  const quote = { code: 'Quote', label: "'" }
  const bound = bindInput(keys, first.slot, quote)
  expect(bound[0]).toEqual({ ...first, ...quote })
  const swapped = bindInput(bound, second.slot, quote)
  expect(swapped[1]).toMatchObject({ ...quote, pitch: second.pitch })
  expect(swapped[0]).toMatchObject({ code: second.code, label: second.label, pitch: first.pitch })
  expect(swapped.filter(k => k.code === 'Quote')).toHaveLength(1)
})

it('protects thumb exits and reserved switches', () => {
  const locked = [...keys, { ...extra, slot: 43, locked: true }]
  for (const key of locked.filter(k => k.thumb || k.locked)) {
    expect(bindInput(locked, key.slot, first)).toBe(locked)
    expect(moveNote(locked, first.slot, key.slot)).toBe(locked)
    expect(assignNote(locked, key.slot, first.pitch)).toBe(locked)
  }
})

it('captures physical keys including localized labels and distinguishes numpad digits', () => {
  const press = (code: string, key: string) => captureKey({ code, key })
  expect(press('KeyQ', 'a')).toEqual({ code: 'KeyQ', label: 'A' })
  expect(press('Numpad1', '1')?.label).not.toBe(press('Digit1', '1')?.label)
  expect(press('Quote', "'")).toEqual({ code: 'Quote', label: "'" })
  expect(press('Space', ' ')?.label).toBe('Space')
  expect(press('ShiftLeft', 'Shift')).toBeUndefined()
  expect(press('', 'Unidentified')).toBeUndefined()
})
