import { keyCenter, type NoteKey } from '../music/board'
import type { Player } from '../music/player'
import { restHintSeconds } from '../../config/practice.json'

function Keys({ notes }: { notes: NoteKey[] }) {
  const ordered = [...notes].sort((a, b) => keyCenter(a) - keyCenter(b) || a.y - b.y)
  return <span className="cue-keys">
    {ordered.map(key => <kbd key={key.slot} className={key.hand}>{key.label}</kbd>)}
  </span>
}

function instruction(player: Player) {
  const { session } = player
  if (session.approaching && !session.running) return 'Press play, then'
  if (session.approaching) return 'Next'
  if (session.correction === 'Hold together') return 'Hold together'
  if (session.remaining.length > 1) return 'Play together'
  if (!session.running) return session.time ? 'Resume with' : 'Start with'
  return 'Play'
}

function Release({ player }: { player: Player }) {
  const lift = player.lift
  const repeat = !player.session.approaching && lift.length === 1 && player.session.remaining.some(t => t.key.code === lift[0]!.code)
  return <>Lift <Keys notes={lift}/>{repeat && ' and play again'}</>
}

function Rest({ player }: { player: Player }) {
  const { session } = player
  const seconds = Math.ceil((session.cue!.time - session.time) / session.speed)
  if (!session.approaching || seconds < restHintSeconds) return null
  return <><small>in {seconds}s</small><button onClick={() => player.move(1)}>Skip rest</button></>
}

export function LearnCue({ player }: { player: Player }) {
  const { session } = player
  if (!session.cue) return session.running ? 'Listening' : 'Press play to listen'
  const remaining = session.remaining.map(t => t.key)
  const down = session.cue.targets.filter(t => session.played.has(t)).map(t => t.key)
  const hint = remaining.length === 1 ? remaining[0]! : undefined
  const error = session.correction && session.correction !== 'Hold together'
  if (player.lift.length) return <>
    {error && <span className="correction">{session.correction}</span>}
    <Release player={player}/>
  </>
  if (down.length) return <>Hold <Keys notes={down}/> and add <Keys notes={remaining}/></>
  return <>
    {error && <span className="correction">{session.correction}</span>}
    {instruction(player)} <Keys notes={remaining}/>
    {hint && <small>{hint.hand} {hint.finger}</small>}<Rest player={player}/>
  </>
}
