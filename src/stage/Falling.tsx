import { height, width, board } from '../music/board'
import type { Session } from '../music/session'
import type { Target } from '../music/arrange'
import { fallSeconds } from '../../config/practice.json'

const columns = [...new Set(board.filter(k => !k.thumb).map(k => k.x))].map(x => ({
  x, y: Math.min(...board.filter(k => k.x === x).map(k => k.y))
}))

function lanes(session: Session) {
  const byColumn = new Map<number, Target[]>()
  for (let i = session.index; i < session.chords.length; i++) {
    const chord = session.chords[i]!
    if (chord.time > session.time + fallSeconds) break
    for (const target of chord.targets) {
      if (session.played.has(target)) continue
      const notes = byColumn.get(target.key.x) ?? []
      notes.push(target)
      byColumn.set(target.key.x, notes)
    }
  }
  return byColumn
}

function bar(note: Target, time: number, next?: Target) {
  const scale = 100 / fallSeconds
  const distance = Math.max(0, note.time - time)
  const duration = Math.min(note.duration, next ? next.time - note.time : Infinity)
  return <div className={`bar ${note.key.hand}`} key={note.time} style={{
    bottom: distance * scale + '%', height: `calc(${duration * scale}% - 5px)`
  }}><b>{note.key.label}</b></div>
}

export function Falling({ session }: { session: Session }) {
  const targets = lanes(session)
  return <div className="falling" aria-hidden>
    {columns.map(({ x, y }) => <div className="lane" key={x} style={{
      left: x / width * 100 + '%', bottom: `calc(var(--unit) * ${height - y + .19})`
    }}>
      {targets.get(x)?.map((target, i, notes) => bar(target, session.time, notes[i + 1]))}
    </div>)}
  </div>
}
