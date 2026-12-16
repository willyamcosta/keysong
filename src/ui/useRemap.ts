import { useEffect, useState } from 'react'
import { pitchName, type Binding, type BoundKey } from '../music/board'
import { assignNote, bindInput, captureKey, moveNote } from '../music/remap'

export type EditMode = 'notes' | 'inputs'

function useCapture(active: boolean, receive: (input: Binding) => void, cancel: () => void) {
  useEffect(() => {
    if (!active) return
    function down(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.code === 'Tab') return
      if (e.target instanceof HTMLElement && e.target.matches('input,select,textarea')) return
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
  if (first.pitch !== null && second.pitch !== null) return 'Swapped notes on ' + first.label + ' and ' + second.label + '.'
  const [from, to] = first.pitch === null ? [second, first] : [first, second]
  return pitchName(from.pitch!) + ' moved to ' + to.label + '.'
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

export function useRemap(keys: BoundKey[], edit: (keys: BoundKey[]) => void) {
  const selection = useSelection(keys)
  const { selected, mode, select, clear, say } = selection
  function bind(input: Binding) {
    if (!selected || !input.code) return
    const swap = keys.some(k => k !== selected && k.code === input.code)
    edit(bindInput(keys, selected.slot, input))
    clear(swap ? 'Swapped inputs ' + selected.label + ' and ' + input.label + '.' : 'Bound to ' + input.label + '.')
  }
  function choose(key: BoundKey) {
    if (selected === key) return clear()
    if (!selected) { select(key.slot); return say('') }
    if (mode === 'inputs') return key.code ? bind(key) : say('Press a key to bind this position.')
    edit(moveNote(keys, selected.slot, key.slot))
    clear(moved(selected, key))
  }
  const assign = (note: number | null) => {
    if (selected) edit(assignNote(keys, selected.slot, note))
    clear(note === null ? 'Note removed.' : pitchName(note) + ' assigned to ' + selected?.label + '.')
  }
  useCapture(!!selected, input => {
    if (mode === 'inputs') return bind(input)
    const other = keys.find(k => k.code === input.code)
    if (other) choose(other)
    else say('Use Rebind keys to add ' + input.label + ' to this board.')
  }, clear)
  return { ...selection, choose, assign }
}
