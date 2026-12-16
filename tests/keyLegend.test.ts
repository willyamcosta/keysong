import { parse } from 'node-html-parser'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { BoundKey } from '../src/music/board'
import type { Player } from '../src/music/player'
import { initialPreset } from '../src/music/presets'
import { bindInput } from '../src/music/remap'
import { Keyboard } from '../src/stage/Keyboard'
import { EditableBoard } from '../src/ui/EditableBoard'

function boards(keys: BoundKey[]) {
  const player = { keys, mode: 'free', lift: [], held: new Map(), holdRemaining: () => 0 } as unknown as Player
  const editor = createElement(EditableBoard, { keys, selected: undefined, choose: () => {} })
  return [editor, createElement(Keyboard, { player })].map(board => parse(renderToStaticMarkup(board)))
}

it('keeps arrow labels and uses matching icons on inactive and rebound playable keys', () => {
  const keys = initialPreset.keys
  const slot = keys.find(k => k.code === 'KeyQ')!.slot
  for (const board of boards(bindInput(keys, slot, { code: 'ArrowUp', label: '↑' }))) {
    const up = board.querySelector('button[data-code=ArrowUp]')!
    expect(up.getAttribute('aria-label')).toContain('↑ · ')
    expect(up.querySelector('b')!.text).toBe('↑')
    for (const [direction, label] of Object.entries({ up: '↑', down: '↓', left: '←', right: '→' })) {
      const arrow = board.querySelectorAll(`b svg.lucide-arrow-${direction}`)
      expect(arrow).toHaveLength(1)
      expect(arrow[0]?.parentNode?.text).toBe(label)
      expect(arrow[0]?.getAttribute('aria-hidden')).toBe('true')
    }
  }
})

it('centers punctuation according to the displayed symbol after a remap', () => {
  const keys = initialPreset.keys
  const slot = keys.find(k => k.code === 'Period')!.slot
  for (const board of boards(bindInput(keys, slot, { code: 'KeyQ', label: "'" }))) {
    const quote = board.querySelector('[data-code=KeyQ] b')!
    expect(quote.text).toBe("'")
    expect(quote.getAttribute('style')).toMatch(/top:[.0-9]+em/)
    for (const code of ['Period', 'Comma', 'Semicolon']) {
      expect(board.querySelector(`[data-code=${code}] b`)!.getAttribute('style')).toContain('top:-')
    }
  }
})
