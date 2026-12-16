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
    <use href="#shell" className="base" strokeWidth=".37" y=".07" />
    <use href="#shell" className="rim" strokeWidth=".34" />
    <use href="#shell" className="plate" strokeWidth=".31" y=".008" />
    <g className="wells">{plates}</g>
  </svg>
})

function position(key: BoundKey): CSSProperties {
  const left = key.x / width * 100 + '%'
  const top = key.y / height * 100 + '%'
  return { left, top }
}

const actions = { target: 'Play now', upcoming: 'Upcoming', lift: 'Lift', rejected: 'Release', '': '' }
type CapProps = { note: BoundKey, player: Player, state: keyof typeof actions, pressed: boolean, remaining: number }

function capState(player: Player, key: BoundKey, targets: Set<number>, lift: Set<number>): CapProps['state'] {
  const held = player.held.get(key.code)
  if (held?.rejected) return 'rejected'
  if (lift.has(key.slot)) return 'lift'
  if (!targets.has(key.slot)) return ''
  return player.session.approaching ? 'upcoming' : 'target'
}

function activate(e: React.KeyboardEvent, player: Player, key: BoundKey) {
  if (e.code !== 'Enter' && e.code !== 'Space') return
  if (player.keys.some(k => k.code === e.code)) return
  e.preventDefault()
  if (e.type === 'keyup') player.up(key.code, 'button')
  else if (!e.repeat) player.down(key, 'button')
}

const Cap = memo(function Cap({ note, player, state, pressed, remaining }: CapProps) {
  const style = { ...position(note), '--remaining': remaining } as CSSProperties
  if (note.exit) return <div className="cap blank exit" style={style} title="Press this thumb on your keyboard to return to layer 0">
    <span><strong>Exit</strong></span>
  </div>
  if (!isNote(note)) return <div className="cap blank" style={style} aria-hidden><span/></div>
  const action = pressed ? actions[state] || 'Held' : actions[state]
  const title = [note.label, pitchName(note.pitch), note.hand + ' ' + note.finger, action].filter(Boolean).join(' · ')
  return <button className={`cap ${note.hand} ${state} ${pressed ? 'pressed' : ''}`} data-code={note.code}
    aria-label={title} title={title} aria-pressed={pressed} style={style}
    onPointerDown={e => {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      player.down(note, e.pointerId)
    }}
    onLostPointerCapture={e => player.up(note.code, e.pointerId)}
    onBlur={() => player.up(note.code, 'button')}
    onKeyDown={e => activate(e, player, note)}
    onKeyUp={e => activate(e, player, note)}>
    <span><b>{note.label}</b><small>{pitchName(note.pitch)}</small>{remaining > 0 && <i className="sustain"/>}</span>
  </button>
})

export function Keyboard({ player }: { player: Player }) {
  const { session, mode } = player
  const targets = new Set(mode === 'free' ? [] : session.remaining.map(t => t.key.slot))
  const lift = new Set(player.lift.map(k => k.slot))
  return <div className="keyboard" aria-label="Split keyboard">
    <Case/>
    {player.keys.map(note => <Cap key={note.slot} player={player} note={note}
      state={capState(player, note, targets, lift)} remaining={player.holdRemaining(note.code)} pressed={player.held.has(note.code)}/>)}
  </div>
}
