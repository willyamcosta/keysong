import { useEffect } from 'react'
import type { Player } from '../music/player'

type Instrument = Pick<Player, 'keys' | 'down' | 'up' | 'pause'>

function reserved(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return true
  const target = event.target
  if (!target || !(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.matches('input:not([type=range]), select, textarea')
}

export function keyboardEvents(player: Instrument, blocked: boolean) {
  function down(event: KeyboardEvent) {
    if (blocked || reserved(event)) return
    const note = player.keys.find(k => k.code && k.code === event.code && !k.thumb)
    // Firefox sends these characters to Quick Find even on layouts without a matching note.
    if (note || event.key === "'" || event.key === '/') event.preventDefault()
    if (note && !event.repeat) player.down(note)
  }
  const up = (event: KeyboardEvent) => player.up(event.code)
  const blur = () => player.pause()
  return { up, blur, down }
}

export function useKeyboard(player: Player, blocked: boolean) {
  useEffect(() => {
    const { up, blur, down } = keyboardEvents(player, blocked)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [player, blocked])
}
