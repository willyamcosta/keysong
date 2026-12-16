import { height, width, pitchName } from '../music/board'
import type { Player } from '../music/player'
import { Keyboard } from './Keyboard'
import { Falling } from './Falling'
import { Staff } from './Staff'
import type { CSSProperties } from 'react'
import './stage.css'

export type View = 'falling' | 'staff' | 'keyboard'

function cue(player: Player) {
  const { mode, session } = player
  if (mode === 'free') {
    const pitches = Array.from(player.held.values(), h => pitchName(h.key.pitch))
    return pitches.join('  ·  ') || 'Play any key'
  }
  if (session.finished) return 'Song complete'
  if (!session.chords.length) return 'All tracks muted'
  if (mode === 'tap') return 'Tap any note key to advance'
  if (mode === 'timed') {
    if (!session.running) return 'Press play or a note key for a count-in'
    if (session.time < 0) return 'Get ready · ' + Math.ceil(-session.time * player.song.bpm / 60)
    return session.score.grade || 'Play in time'
  }
  if (!session.next?.targets.length) return session.running ? 'Listening' : 'Press play to listen'
  return <>{session.running ? 'Play' : 'Start with'} {session.remaining.map(t =>
    <kbd key={t.key.slot} className={t.key.hand}>{t.key.label}</kbd>)}</>
}

export function Stage({ player, view }: { player: Player, view: View }) {
  const { session, status } = player
  const display = player.mode === 'free' ? 'keyboard' : view
  const style = { '--rows': height, '--cols': width } as CSSProperties
  return <main className={`stage ${display}-view`} style={style}>
    <div className="deck">
      {display === 'falling' && <Falling session={session}/>}
      {display === 'staff' && <Staff session={session} bpm={player.song.bpm}/>}
      <Keyboard player={player} />
    </div>
    <div className="prompt" role="status">
      {status.state === 'ready' ? cue(player) : status.message}
    </div>
  </main>
}
