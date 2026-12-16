import type { CSSProperties } from 'react'
import { pitchName } from '../music/board'
import { useBoardFrame } from './surface'
import type { Open } from '../ui/Controls'
import type { Player } from '../music/player'
import { LearnCue } from './LearnCue'
import { Keyboard } from './Keyboard'
import { Falling } from './Falling'
import { Staff } from './Staff'
import './stage.css'

export type View = 'falling' | 'staff' | 'keyboard'

function timingCue(player: Player) {
  const { session, song } = player
  if (!session.running) return session.time > 0 ? 'Press play to resume' : 'Press play or a note key for a count-in'
  if (session.time < 0) return 'Get ready · ' + Math.ceil(-session.time * song.bpm / 60)
  return session.score.grade || 'Play in time'
}

function cue(player: Player, open: Open) {
  const { mode, session } = player
  if (mode === 'free') {
    const pitches = Array.from(player.held.values(), h => pitchName(h.key.pitch))
    return pitches.join('  ·  ') || 'Play a gold key'
  }
  if (session.finished) return <>{completion(player)}<button onClick={() => open('songs')}>Choose another song</button></>
  if (!session.chords.length || player.missingPart) {
    const part = player.hands === 'both' ? 'your hands' : 'the ' + player.hands + ' hand'
    return <>{!session.chords.length ? 'All tracks muted' : 'No notes for ' + part}
      <button onClick={() => open('tracks')}>Assign tracks</button></>
  }
  if (mode === 'tap') return 'Tap any note key to advance'
  if (player.listening) return session.running ? 'Listening' : 'Press play to listen'
  if (mode === 'timed') return timingCue(player)
  return <LearnCue player={player}/>
}

function completion({ session }: Player) {
  const { hits, count, points } = session.score
  if (!session.scoring || !count) return 'Song complete'
  return `Score ${Math.round(points / count)}% · ${hits} of ${count} hits`
}

export function Stage({ player, view, open }: { player: Player, view: View, open: Open }) {
  const { session, status, keys } = player
  const frame = useBoardFrame(keys)
  const display = player.mode === 'free' ? 'keyboard' : view
  const style = { '--rows': frame.height, '--cols': frame.width } as CSSProperties
  return <main className={`stage ${display}-view`} style={style}>
    <div className="deck">
      {display === 'falling' && <Falling session={session} frame={frame}/>}
      {display === 'staff' && <Staff session={session} bpm={player.song.bpm}/>}
      <Keyboard player={player} frame={frame}/>
    </div>
    <div className="prompt" role="status">
      {status.state === 'error' ? status.message : cue(player, open)}
      {['warning', 'loading'].includes(status.state) && <small className="sound-status">{status.message}</small>}
    </div>
  </main>
}
