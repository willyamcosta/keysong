import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { groupLanes, laneColumns, layoutLane, placeBars, type Beat } from './lanes'
import { boardSize, type BoundKey } from '../music/board'
import type { Session } from '../music/session'

function Bars({ beats, session }: { beats: Beat[], session: Session }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, resize] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry!.contentRect.height))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const lane = useMemo(() => layoutLane(beats, size), [beats, size])
  return <div ref={ref} className="bars">
    {placeBars(lane, session).map(({ time, bottom, height, notes }) => {
      const { key, ghost } = notes[0]!
      const label = notes.map(note => note.key.label).join(' ')
      return <div className={`bar ${key.hand}${ghost ? ' ghost' : ''}`} key={time} style={{ bottom, height }}>
        <b style={{ fontSize: `min(1em, ${135 / label.length}cqw)` }}>{label}</b>
      </div>
    })}
  </div>
}

export function Falling({ session, keys }: { session: Session, keys: BoundKey[] }) {
  const { width, height } = useMemo(() => boardSize(keys), [keys])
  const columns = useMemo(() => laneColumns(keys), [keys])
  const lanes = useMemo(() => groupLanes(session.chords), [session.chords])
  return <div className="falling" aria-hidden>
    {columns.map(({ x, y }, i) => <div className="lane" key={x} style={{
      left: x / width * 100 + '%', bottom: `calc(var(--unit) * ${height - y + .19})`,
      borderRight: columns[i + 1]?.x === x + 1 ? undefined : '1px solid #fff1'
    }}>
      {lanes.has(x) && <Bars beats={lanes.get(x)!} session={session}/>}
    </div>)}
  </div>
}
