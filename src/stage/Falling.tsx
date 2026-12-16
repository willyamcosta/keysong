import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { barWidth, staggeredBarWidth } from '../../config/practice.json'
import { barCenter, laneGuides, groupLanes, laneColumns, layoutLane, placeBars, type Beat } from './lanes'
import { boardSize, type BoundKey } from '../music/board'
import type { Session } from '../music/session'

type LaneProps = { beats: Beat[], session: Session, guide: number }

function useLaneHeight() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, resize] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry!.contentRect.height))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return { ref, size }
}

function Bars({ beats, session, guide }: LaneProps) {
  const { ref, size } = useLaneHeight()
  const lane = useMemo(() => layoutLane(beats, size), [beats, size])
  return <div ref={ref} className="bars">
    {placeBars(lane, session).map(({ time, bottom, height, notes }) => {
      const { key, ghost } = notes[0]!
      const label = notes.map(note => note.key.label).join(' ')
      const width = key.lane === undefined ? barWidth : staggeredBarWidth
      const left = (barCenter(key, guide) - guide + .5 - width / 2) * 100 + '%'
      const style = { bottom, height, left, width: width * 100 + '%' }
      return <div className={`bar ${key.hand}${ghost ? ' ghost' : ''}`} key={time} style={style}>
        <b style={{ fontSize: `min(1em, ${135 / label.length}cqw)` }}>{label}</b>
      </div>
    })}
  </div>
}

export function Falling({ session, keys }: { session: Session, keys: BoundKey[] }) {
  const { width, height } = useMemo(() => boardSize(keys), [keys])
  const columns = useMemo(() => laneColumns(keys), [keys])
  const guides = useMemo(() => laneGuides(keys, columns), [keys, columns])
  const lanes = useMemo(() => groupLanes(session.chords), [session.chords])
  return <div className="falling" aria-hidden>
    {columns.map(({ x, y }, i) => <div className="lane" key={x} style={{
      left: (guides.get(x)! - .5) / width * 100 + '%', bottom: `calc(var(--unit) * ${height - y + .19})`,
      boxShadow: columns[i + 1]?.x === x + 1 ? undefined : 'inset -1px 0 #fff1'
    }}>
      {lanes.has(x) && <Bars beats={lanes.get(x)!} guide={guides.get(x)!} session={session}/>}
    </div>)}
  </div>
}
