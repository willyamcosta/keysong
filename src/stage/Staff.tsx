import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import '@vexflow-fonts/bravura/index.css'
import { legendOffsets } from '../ui/KeyLegend'
import { staffSeconds, staffLabelHeight } from '../../config/practice.json'
import { lowerBound, type Session } from '../music/session'
import { clefs, engrave, scoreX, type Cluster, type Head, type StaffId } from './score'

const playhead = 155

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

function ShortFlag({ x, y, double }: { x: number, y: number, double: boolean }) {
  const stroke = 'l5 3v4l-5 -3z'
  return <path d={`M${x} ${y} ${stroke}${double ? ' m0 8' + stroke : ''}`} fill="currentColor"/>
}

function Stem({ heads, beats, up, center, compact }: Cluster & { center: number }) {
  if (beats >= 3.5) return null
  const low = heads[0]!
  const high = heads.at(-1)!
  const x = up ? 13.6 : .6
  const y = up ? low.y - 1 : high.y + 1
  const end = up ? Math.max(center - 52, high.y - 38) : Math.min(center + 42, low.y + 38)
  const flag = beats < .42 ? 0xe242 : 0xe240
  return <g>
    <path d={`M${x} ${y}V${end}`} stroke="currentColor" strokeWidth={1.35}/>
    {compact && <ShortFlag x={x} y={end} double={beats < .42}/>}
    {!compact && beats < .85 && <text className="symbol" x={x} y={end}>{String.fromCodePoint(flag + Number(!up))}</text>}
  </g>
}

function Legend({ heads, halfLabel, labelRow, y }: Cluster & { y: number }) {
  const baseline = y + 66 + labelRow * staffLabelHeight
  return <>
    {heads.length > 1 && <rect x={-halfLabel - 3} y={baseline - 18} width={halfLabel * 2 + 6} height="23"
      rx="5" fill="currentColor" fillOpacity=".12"/>}
    <text className="notation-key" textAnchor="middle" y={baseline}>
      {heads.map((head, i) => {
        const offset = legendOffsets.get(head.label)
        const baselineShift = offset && `calc(-1 * ${offset})`
        return <Fragment key={i}>
          {i > 0 && ' '}<tspan fill="currentColor" className={noteClass(head)} style={{ baselineShift }}>{head.label}</tspan>
        </Fragment>
      })}
    </text>
  </>
}

function Group({ cluster, staff }: { cluster: Cluster, staff: StaffId }) {
  const { heads, beats, scale, offset } = cluster
  return <g className={noteClass(heads.find(h => !h.ghost) ?? heads[0]!)}>
    <g transform={`translate(${offset} 0) scale(${scale} 1) translate(-7 0)`}>
      <Stem {...cluster} center={clefs[staff].y}/>
      {heads.map((head, i) => <HeadMark head={head} open={beats >= 1.75} key={i}/>)}
    </g>
    <Legend {...cluster} y={clefs[staff].y}/>
  </g>
}

type Score = ReturnType<typeof engrave>

function rowSpace(score: Score, side: StaffId) {
  return score.reduce((height, group) => Math.max(height, group[side]?.labelRow ?? 0), 0) * staffLabelHeight
}

function Symbols({ score, time, span, extra }: { score: Score, time: number, span: number, extra: number }) {
  const origin = playhead - scoreX(time)
  const first = lowerBound(score, time - staffSeconds * .3)
  const visible = []
  for (let i = first; i < score.length; i++) {
    const column = score[i]!
    const x = origin + column.x
    if (x > span + 160) break
    if (x < -100) continue
    visible.push(<g key={i} transform={`translate(${x} 0)`} opacity={x < playhead - 1 ? .42 : 1}>
      {column.right && <Group staff="right" cluster={column.right}/>}
      {column.left && <g transform={`translate(0 ${extra})`}><Group staff="left" cluster={column.left}/></g>}
    </g>)
  }
  return <g clipPath="url(#notation)">{visible}</g>
}

function useSpan(height: number) {
  const ref = useRef<SVGSVGElement>(null)
  const [span, setSpan] = useState(1200)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect
      const scale = Math.min(1.1, box.width / 420, box.height / height)
      if (scale > 0) setSpan(Math.min(2400, box.width / scale))
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [height])
  return { ref, span }
}

export function Staff({ session, bpm }: { session: Session, bpm: number }) {
  const score = useMemo(() => engrave(session.chords, bpm), [session.chords, bpm])
  const extra = useMemo(() => rowSpace(score, 'right'), [score])
  const height = 268 + extra + useMemo(() => rowSpace(score, 'left'), [score])
  const { ref, span } = useSpan(height)
  return <svg ref={ref} className="staff" viewBox={`0 0 ${span} ${height}`} aria-label="Treble and bass staves">
    <defs><clipPath id="notation"><rect x="65" width={span - 75} height={height}/></clipPath></defs>
    <Lines staff="right" span={span}/>
    <g transform={`translate(0 ${extra})`}><Lines staff="left" span={span}/></g>
    <path d={`M${playhead} 10V108 M${playhead} ${140 + extra}v94`} stroke="var(--gold)" strokeWidth={2}/>
    <Symbols {...{ score, span, extra }} time={session.time}/>
  </svg>
}
