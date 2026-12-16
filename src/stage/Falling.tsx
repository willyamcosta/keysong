import { useLayoutEffect, useRef, useState } from 'react'
import { placeBars } from './lanes'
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
    for (const target of [...chord.targets, ...chord.ghosts]) {
      if (session.played.has(target)) continue
      const notes = byColumn.get(target.key.x) ?? []
      notes.push(target)
      byColumn.set(target.key.x, notes)
    }
  }
  return byColumn
}

function Bars({ notes, time }: { notes: Target[], time: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, resize] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry!.contentRect.height))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const bars = placeBars(notes, time, size)
  return <div ref={ref} className="bars">
    {notes.map((note, i) => <div className={`bar ${note.key.hand}${note.ghost ? ' ghost' : ''}`} key={note.time} style={bars[i]}>
      <b>{note.key.label}</b>
    </div>)}
  </div>
}

export function Falling({ session }: { session: Session }) {
  const targets = lanes(session)
  return <div className="falling" aria-hidden>
    {columns.map(({ x, y }, i) => <div className="lane" key={x} style={{
      left: x / width * 100 + '%', bottom: `calc(var(--unit) * ${height - y + .19})`,
      borderRight: columns[i + 1]?.x === x + 1 ? undefined : '1px solid #fff1'
    }}>
      <Bars notes={targets.get(x) ?? []} time={session.time}/>
    </div>)}
  </div>
}
