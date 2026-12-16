import { useEffect } from 'react'
import type { Player } from '../music/player'

export function useKeyboard(player: Player, blocked: boolean) {
  useEffect(() => {
    const up = (event: KeyboardEvent) => player.up(event.code)
    const blur = () => player.pause()
    const down = (event: KeyboardEvent) => {
      if (blocked || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return
      if (event.target instanceof HTMLElement && event.target.matches('input:not([type=range]), select, textarea')) return
      const key = player.keys.find(k => k.code === event.code && !k.thumb)
      if (!key) return
      event.preventDefault()
      if (!event.repeat) player.down(key)
    }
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
