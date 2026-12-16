import type { Binding } from '../music/board.ts'

const symbols = new Map<string, Binding>()

function register(code: string, label: string, ...aliases: string[]) {
  const binding = { code, label }
  for (const alias of aliases) {
    symbols.set('KC_' + alias, binding)
  }
}

register('Space', 'Space', 'SPC', 'SPACE')
register('Backspace', '⌫', 'BSPC', 'BSPACE', 'BACKSPACE')
register('Enter', '↵', 'ENT', 'ENTER')
register('Escape', 'Esc', 'ESC', 'ESCAPE')
register('Tab', 'Tab', 'TAB')
register('Quote', "'", 'QUOT', 'QUOTE')
register('Comma', ',', 'COMM', 'COMMA')
register('Period', '.', 'DOT')
register('Slash', '/', 'SLSH', 'SLASH')
register('Semicolon', ';', 'SCLN', 'SCOLON', 'SEMICOLON')
register('Backquote', '`', 'GRV', 'GRAVE')
register('Minus', '-', 'MINS', 'MINUS')
register('Equal', '=', 'EQL', 'EQUAL')
register('BracketLeft', '[', 'LBRC', 'LBRACKET', 'LEFT_BRACKET')
register('BracketRight', ']', 'RBRC', 'RBRACKET', 'RIGHT_BRACKET')
register('Backslash', '\\', 'BSLS', 'BSLASH', 'BACKSLASH')
register('ArrowUp', '↑', 'UP')
register('ArrowDown', '↓', 'DOWN')
register('ArrowLeft', '←', 'LEFT')
register('ArrowRight', '→', 'RGHT', 'RIGHT')
register('Delete', 'Del', 'DEL', 'DELETE')
register('Insert', 'Ins', 'INS', 'INSERT')
register('PageUp', 'PgUp', 'PGUP', 'PAGE_UP')
register('PageDown', 'PgDn', 'PGDN', 'PAGE_DOWN')
register('Home', 'Home', 'HOME')
register('End', 'End', 'END')

export function bindingFor(keycode: string): Binding | undefined {
  const label = keycode.slice(3)
  if (/^KC_[A-Z]$/.test(keycode)) return { code: 'Key' + label, label }
  if (/^KC_[0-9]$/.test(keycode)) return { code: 'Digit' + label, label }
  if (/^KC_F([1-9]|1\d|2[0-4])$/.test(keycode)) return { code: label, label }
  return symbols.get(keycode)
}

export function tapCode(keycode: string): string {
  const tapHold = /^(?:MT|LT)\([^,]+,\s*(KC_\w+)\s*\)$/
  const shorthand = /^(?:[A-Z_]+_T|LT\d+)\(\s*(KC_\w+)\s*\)$/
  return tapHold.exec(keycode)?.[1] ?? shorthand.exec(keycode)?.[1] ?? keycode
}
