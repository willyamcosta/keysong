import { useEffect, useState } from 'react'
import type { Player } from '../music/player'
import { isNote } from '../music/board'
import { mappingHintSeconds } from '../../config/practice.json'

type Instrument = Pick<Player, 'keys' | 'down' | 'up' | 'pause'>

function reserved(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return true
  const target = event.target
  if (!target || !(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.matches('input:not([type=range]), select, textarea')
}

export function keyboardEvents(player: Instrument, blocked: boolean, hint?: (label: string) => void) {
  function down(event: KeyboardEvent) {
    if (blocked || reserved(event)) return
    const note = player.keys.find(k => k.code === event.code && isNote(k))
    // Firefox sends these characters to Quick Find even on layouts without a matching note.
    if (note || event.key === "'" || event.key === '/') event.preventDefault()
    if (event.repeat) return
    if (note || event.key === 'Escape') hint?.('')
    else if (event.key.length === 1 && event.key.trim()) hint?.(event.key)
    if (note) player.down(note)
  }
  const up = (event: KeyboardEvent) => player.up(event.code)
  const blur = () => player.pause()
  return { up, blur, down }
}

function listen({ down, up, blur }: ReturnType<typeof keyboardEvents>) {
  const controller = new AbortController()
  const { signal } = controller
  window.addEventListener('keydown', down, { signal })
  window.addEventListener('keyup', up, { signal })
  window.addEventListener('blur', blur, { signal })
  return controller
}

export function useKeyboard(player: Player, blocked: boolean) {
  const [unmapped, setUnmapped] = useState('')
  useEffect(() => {
    let timer: number | undefined
    function hint(label: string) {
      clearTimeout(timer)
      setUnmapped(label)
      if (label) timer = window.setTimeout(() => setUnmapped(''), mappingHintSeconds * 1000)
    }
    if (blocked) hint('')
    const controller = listen(keyboardEvents(player, blocked, hint))
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [player, blocked])
  return unmapped
}
