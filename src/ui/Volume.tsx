import { Volume2, VolumeX } from 'lucide-react'
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Player } from '../music/player'
import { restoreVolume } from '../music/practiceState'
import './volume.css'

function useVolumeMenu() {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(event: Event) {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])
  return { open, setOpen, trigger, anchor }
}

type LevelProps = { player: Player, percent: number, last: { current: number } }

function Level({ player, percent, last }: LevelProps) {
  const label = percent ? 'Mute sound' : 'Unmute sound'
  function change(value: number) {
    if (value > 0) last.current = value
    player.setVolume(value)
  }
  return <>
    <button className="icon" aria-label={label} title={label} onClick={() => change(percent ? 0 : last.current)}>
      {percent ? <Volume2/> : <VolumeX/>}
    </button>
    <input type="range" aria-label="Volume" min="0" max="100" step="1" value={percent}
      autoFocus aria-valuetext={percent + '%'} style={{ '--fill': percent + '%' } as CSSProperties}
      onChange={e => change(e.target.valueAsNumber / 100)}/>
    <span aria-hidden>{percent}%</span>
  </>
}

function useLastVolume(player: Player) {
  const [initial] = useState(() => player.volume || restoreVolume())
  const last = useRef(initial)
  return last
}

export function Volume({ player }: { player: Player }) {
  const { open, setOpen, trigger, anchor } = useVolumeMenu()
  const last = useLastVolume(player)
  const id = useId(), percent = Math.round(player.volume * 100)
  function handleKey(event: KeyboardEvent) {
    if (open || event.key === ' ' || event.key === 'Enter') event.stopPropagation()
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    trigger.current?.focus()
  }
  return <div className="volume" ref={anchor} onKeyDown={handleKey}>
    <button ref={trigger} className="icon" aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
      aria-label="Volume controls" title={'Volume · ' + percent + '%'} onClick={() => setOpen(!open)}>
      {percent ? <Volume2/> : <VolumeX/>}
    </button>
    {open && <div id={id} className="volume-menu row" role="dialog" aria-label="Volume controls" tabIndex={-1}>
      <Level {...{ player, percent, last }}/>
    </div>}
  </div>
}
