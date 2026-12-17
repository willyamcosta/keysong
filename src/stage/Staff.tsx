import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import '@vexflow-fonts/bravura/index.css'
import { staffSeconds } from '../../config/practice.json'
import { lowerBound, type Session } from '../music/session'
import { clefs, engrave, scoreX, type Cluster, type Head, type StaffId } from './score'

const playhead = 155
const staves = ['right', 'left'] as const

function Lines({ staff, span }: { staff: StaffId, span: number }) {
  const clef = clefs[staff]
  return <g transform={`translate(0 ${clef.y})`}>
    {[-2, -1, 0, 1, 2].map(i => <path key={i} d={`M10 ${i * 12} H${span - 10}`} className="staff-line" />)}
    <text className="symbol" x="20" y={staff === 'right' ? 12 : -12}>{clef.glyph}</text>
  </g>
}

function noteClass({ hand, ghost }: Head) {
  return ghost ? hand + ' ghost' : hand
}

function HeadMark({ head, open }: { head: Head, open: boolean }) {
  const { accidental, steps, y, shift, markX } = head
  return <g className={noteClass(head)} transform={`translate(0 ${y})`}>
    {Math.abs(steps) >= 6 && <path d={`M${shift - 5} 0h24`} stroke="currentColor"/>}
    <text className="symbol" x={shift}>{open ? '\uE0A3' : '\uE0A4'}</text>
    {accidental && <text className="symbol" x={markX}>{'\uE262'}</text>}
  </g>
}

function Stem({ heads, beats, up, center }: Cluster & { center: number }) {
  if (beats >= 3.5) return null
  const low = heads[0]!
  const high = heads.at(-1)!
  const x = up ? 13.6 : .6
  const y = up ? low.y - 1 : high.y + 1
  const end = up ? Math.max(center - 52, high.y - 38) : Math.min(center + 42, low.y + 38)
  const flag = beats < .42 ? 0xe242 : 0xe240
  return <g>
    <path d={`M${x} ${y}V${end}`} stroke="currentColor" strokeWidth={1.35}/>
    {beats < .85 && <text className="symbol" x={x} y={end}>{String.fromCodePoint(flag + Number(!up))}</text>}
  </g>
}

function Group({ cluster, staff }: { cluster: Cluster, staff: StaffId }) {
  const { heads, beats, before, after, ink, halfLabel } = cluster
  const glyphs = Math.min(1, before / ink.left, after / ink.right)
  const labels = Math.min(1, before / halfLabel, after / halfLabel)
  return <g className={noteClass(heads.find(h => !h.ghost) ?? heads[0]!)}>
    <g transform={`scale(${glyphs} 1) translate(-7 0)`}>
      <Stem {...cluster} center={clefs[staff].y}/>
      {heads.map((head, i) => <HeadMark head={head} open={beats >= 1.75} key={i}/>)}
    </g>
    <text className="notation-key" textAnchor="middle" y={clefs[staff].y + 66}
      transform={`scale(${labels} 1)`} wordSpacing="-6">
      {heads.map((head, i) => <Fragment key={i}>
        {i > 0 && ' '}<tspan fill="currentColor" className={noteClass(head)}>{head.label}</tspan>
      </Fragment>)}
    </text>
  </g>
}

type Score = ReturnType<typeof engrave>

function Symbols({ score, time, span }: { score: Score, time: number, span: number }) {
  const origin = playhead - scoreX(time)
  const first = lowerBound(score, time - staffSeconds * .3)
  const visible = []
  for (let i = first; i < score.length; i++) {
    const column = score[i]!
    const x = origin + column.x
    if (x > span + 160) break
    if (x < -100) continue
    visible.push(<g key={i} transform={`translate(${x} 0)`} opacity={x < playhead - 1 ? .42 : 1}>
      {staves.map(staff => column[staff] && <Group key={staff} staff={staff} cluster={column[staff]}/>)}
    </g>)
  }
  return <g clipPath="url(#notation)">{visible}</g>
}

export function Staff({ session, bpm }: { session: Session, bpm: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const [span, setSpan] = useState(1200)
  const score = useMemo(() => engrave(session.chords, bpm), [session.chords, bpm])
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSpan(Math.max(420, Math.min(1200, entry!.contentRect.width * 1.2))))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return <svg ref={ref} className="staff" viewBox={`0 0 ${span} 268`} aria-label="Treble and bass staves">
    <defs><clipPath id="notation"><rect x="65" width={span - 75} height="268"/></clipPath></defs>
    {staves.map(staff => <Lines key={staff} staff={staff} span={span}/>)}
    <path d={`M${playhead} 10V108 M${playhead} 140V234`} stroke="var(--gold)" strokeWidth={2}/>
    <Symbols {...{ score, span }} time={session.time}/>
  </svg>
}
