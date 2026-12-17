import { useMemo, useSyncExternalStore } from 'react'
import { boardSize, isNote, type BoundKey } from '../music/board'

export type BoardFrame = ReturnType<typeof boardFrame>

export function boardFrame(keys: BoundKey[], compact = false) {
  const playing = compact ? keys.filter(key => isNote(key) || key.thumb || key.exit) : keys
  if (playing === keys || !playing.some(isNote)) return { keys, x: 0, y: 0, ...boardSize(keys) }
  // Crop the drawing only. Falling lanes and session targets use the original coordinates.
  const x = Math.min(...playing.map(key => key.x))
  const y = Math.min(...playing.map(key => key.y))
  const { width, height } = boardSize(playing)
  return { keys: playing, x, y, width: width - x, height: height - y }
}

const compact = typeof matchMedia === 'function' && matchMedia('(max-width: 580px), (max-height: 540px)')

function observeSize(update: () => void) {
  if (!compact) return () => {}
  compact.addEventListener('change', update)
  return () => compact.removeEventListener('change', update)
}

export function useBoardFrame(keys: BoundKey[]) {
  const small = useSyncExternalStore(observeSize, () => compact && compact.matches, () => false)
  return useMemo(() => boardFrame(keys, small), [keys, small])
}
