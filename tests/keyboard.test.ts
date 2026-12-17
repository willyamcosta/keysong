import { expect, it, vi } from 'vitest'
import { readBindings } from '../src/music/bindings'
import { defaults } from './split'
import { keyboardEvents } from '../src/ui/keyboard'

function input(keys = defaults, blocked = false) {
  const player = { keys, down: vi.fn(), up: vi.fn(), pause: vi.fn() }
  const handlers = keyboardEvents(player, blocked)
  return { player, ...handlers }
}

function event(code: string, key: string, flags: Partial<KeyboardEvent> = {}) {
  return Object.assign(new Event('keydown', { cancelable: true }), {
    code, key, ...flags
  }) as KeyboardEvent
}

it('suppresses Firefox Quick Find without playing an unassigned apostrophe', () => {
  const { player, down } = input()
  const quote = event('Quote', "'")
  down(quote)
  expect(quote.defaultPrevented).toBe(true)
  expect(player.down).not.toHaveBeenCalled()
})

it('honors an explicit apostrophe binding without retriggering held notes', () => {
  const layer = Array<string>(40).fill('KC_NO')
  layer[0] = 'KC_QUOT'
  const { player, down, up } = input(readBindings({ layers: [layer] }, 0, defaults).keys)
  const quote = event('Quote', "'")
  down(quote)
  down(event('Quote', "'", { repeat: true }))
  up(quote)
  expect(quote.defaultPrevented).toBe(true)
  expect(player.down).toHaveBeenCalledOnce()
  expect(player.down).toHaveBeenCalledWith(expect.objectContaining({ code: 'Quote' }))
  expect(player.up).toHaveBeenCalledWith('Quote')
})

it.each(['Slash', 'IntlRo'])('blocks slash Quick Find even for unbound %s', code => {
  const { player, down } = input(defaults.filter(k => k.code !== code))
  const shortcut = event(code, '/')
  down(shortcut)
  expect(shortcut.defaultPrevented).toBe(true)
  expect(player.down).not.toHaveBeenCalled()
})

it('leaves dialogs, composition and browser commands alone', () => {
  for (const flags of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }, {}]) {
    const { player, down } = input(defaults, !Object.keys(flags).length)
    const quote = event('Quote', "'", flags)
    down(quote)
    expect(quote.defaultPrevented).toBe(false)
    expect(player.down).not.toHaveBeenCalled()
  }
})

it('reports an unbound printable key once, then clears the hint on a mapped press', () => {
  const { player } = input()
  const hint = vi.fn()
  const { down } = keyboardEvents(player, false, hint)
  down(event('Quote', "'"))
  down(event('Quote', "'", { repeat: true }))
  down(event('Space', ' '))
  down(event('Quote', "'", { ctrlKey: true }))
  down(event('KeyQ', 'q'))
  expect(hint.mock.calls).toEqual([["'"], ['']])
  expect(player.down).toHaveBeenCalledOnce()
})

it('leaves navigation alone for displayed keys that have no note', () => {
  const { player, down } = input([{ ...defaults[0]!, code: 'Tab', pitch: null }])
  const tab = event('Tab', 'Tab')
  down(tab)
  expect(tab.defaultPrevented).toBe(false)
  expect(player.down).not.toHaveBeenCalled()
})
