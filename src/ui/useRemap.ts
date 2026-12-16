import { useEffect, useState } from 'react'
import { pitchName, type Binding, type BoundKey } from '../music/board'
import { assignNote, bindInput, captureKey, moveNote } from '../music/remap'

export type EditMode = 'notes' | 'inputs'

function keyName({ code, label }: Binding) {
  if (label === "'") return "Apostrophe (')"
  if (label === ';') return 'Semicolon (;)'
  if (label.length === 1 && !/[\p{L}\p{N}]/u.test(label)) return code + ' (' + label + ')'
  return label
}

function shouldCapture(e: KeyboardEvent) {
  if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.code === 'Tab') return false
  if (!(e.target instanceof HTMLElement)) return true
  if (e.target.matches('input,select,textarea')) return false
  if (e.code !== 'Enter' && e.code !== 'Space') return true
  return !e.target.matches('button') || e.target.matches('.edit-board [aria-pressed=true]')
}

function useCapture(active: boolean, receive: (input: Binding) => void, cancel: () => void) {
  useEffect(() => {
    if (!active) return
    function down(e: KeyboardEvent) {
      if (!shouldCapture(e)) return
      if (e.code === 'Escape') {
        e.preventDefault()
        return cancel()
      }
      const binding = captureKey(e)
      if (!binding) return
      e.preventDefault()
      if (!e.repeat) receive(binding)
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [active, receive, cancel])
}

function moved(first: BoundKey, second: BoundKey) {
  if (first.pitch === null && second.pitch === null) return 'Both positions are empty.'
  if (first.pitch !== null && second.pitch !== null) return 'Swapped notes on ' + keyName(first) + ' and ' + keyName(second) + '.'
  const [from, to] = first.pitch === null ? [second, first] : [first, second]
  return pitchName(from.pitch!) + ' moved to ' + keyName(to) + '.'
}

function useSelection(keys: BoundKey[]) {
  const [slot, select] = useState<number>()
  const [mode, setMode] = useState<EditMode>('notes')
  const [message, say] = useState('')
  function clear(message = '') {
    select(undefined)
    say(message)
  }
  function switchMode(next: EditMode) {
    setMode(next)
    say('')
  }
  return { selected: keys.find(k => k.slot === slot), select, message, say, mode, switchMode, clear }
}

type Selection = ReturnType<typeof useSelection>
type Edit = (keys: BoundKey[]) => void

function actions(keys: BoundKey[], edit: Edit, { selected, mode, select, clear, say }: Selection) {
  function bind(input: Binding, position = selected) {
    if (!position || !input.code) return
    const swap = keys.some(k => k !== position && k.code === input.code)
    edit(bindInput(keys, position.slot, input))
    const result = keyName(position) + ' and ' + keyName(input)
    clear(swap ? 'Swapped inputs ' + result + '.' : 'Bound position to ' + keyName(input) + '.')
  }
  function choose(key: BoundKey, source = selected) {
    if (source === key) return clear()
    if (!source) { select(key.slot); return say('') }
    if (mode === 'inputs') return key.code ? bind(key, source) : say('Press a key to bind this position.')
    edit(moveNote(keys, source.slot, key.slot))
    clear(moved(source, key))
  }
  return { choose, bind }
}

export function useRemap(keys: BoundKey[], edit: Edit) {
  const selection = useSelection(keys)
  const { selected, mode, say, clear } = selection
  const { choose, bind } = actions(keys, edit, selection)
  function assign(note: number | null) {
    if (!selected) return
    edit(assignNote(keys, selected.slot, note))
    clear(note === null ? 'Note removed.' : pitchName(note) + ' assigned to ' + keyName(selected) + '.')
  }
  useCapture(!!selected, input => {
    if (mode === 'inputs') return bind(input)
    const other = keys.find(k => k.code === input.code)
    if (other) choose(other)
    else say('Use Rebind keys to add ' + keyName(input) + ' to this board.')
  }, clear)
  return { ...selection, choose, assign }
}
