import { memo, type CSSProperties } from 'react'
import { board, width, height, isNote, pitchName, type BoundKey } from '../music/board'
import type { Player } from '../music/player'

const plates = board.map(key => (
  <rect key={key.slot} x={key.x} y={key.y} width="1" height="1" rx=".14" />
))

const joins = board.filter(k => k.thumb).map(k => (
  <rect key={k.slot} x={k.x} y={k.y - .55} width="1" height="1.3" rx=".28"/>
))

const Case = memo(function Case() {
  return <svg className="case" viewBox={`0 0 ${width} ${height}`} aria-hidden>
    <defs><g id="shell">{joins}{plates}</g></defs>
    <use href="#shell" fill="#0c0d0f" stroke="#0c0d0f" strokeWidth=".37" y=".07" />
    <use href="#shell" fill="#484a4e" stroke="#484a4e" strokeWidth=".34" />
    <use href="#shell" fill="#2c2e32" stroke="#2c2e32" strokeWidth=".31" y=".008" />
    <g fill="#101113">{plates}</g>
  </svg>
})

function position(key: BoundKey): CSSProperties {
  return { left: key.x / width * 100 + '%', top: key.y / height * 100 + '%' }
}

type CapProps = { note: BoundKey, player: Player, target: boolean, pressed: boolean }

const Cap = memo(function Cap({ note, player, target, pressed }: CapProps) {
  const style = position(note)
  if (!isNote(note)) return <div className="cap blank" style={style} aria-hidden><span/></div>
  const title = `${note.label} · ${pitchName(note.pitch)} · ${note.hand} ${note.finger}`
  const state = [target && 'target', pressed && 'pressed'].filter(Boolean).join(' ')
  return <button className={`cap ${note.hand} ${state}`} data-code={note.code}
    aria-label={title} title={title} aria-pressed={pressed} style={style}
    onPointerDown={e => {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      player.down(note)
    }}
    onLostPointerCapture={() => player.up(note.code)}
    onKeyDown={e => { if (['Enter', 'Space'].includes(e.code)) player.down(note) }}
    onKeyUp={e => { if (['Enter', 'Space'].includes(e.code)) player.up(note.code) }}>
    <span><b>{note.label}</b><small>{pitchName(note.pitch)}</small></span>
  </button>
})

export function Keyboard({ player }: { player: Player }) {
  const { session, mode } = player
  const next = mode === 'free' ? [] : session.remaining
  return <div className="keyboard" aria-label="Split keyboard">
    <Case/>
    {player.keys.map(note => <Cap key={note.slot} player={player} note={note}
      target={next.some(t => t.key.slot === note.slot)} pressed={player.held.has(note.code)}/>)}
  </div>
}
