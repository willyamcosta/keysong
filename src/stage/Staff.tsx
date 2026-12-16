import { useRef, useLayoutEffect, useState } from 'react'
import '@vexflow-fonts/bravura/index.css'
import { staffSeconds } from '../../config/practice.json'
import { lowerBound, type Session } from '../music/session'
import type { Target } from '../music/arrange'
import type { Hand } from '../music/board'

const degree = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]
const clefs = { right: { middle: 41, y: 64, glyph: '\uE050' }, left: { middle: 29, y: 184, glyph: '\uE062' } }

function Lines({ hand }: { hand: Hand }) {
  const clef = clefs[hand]
  return <g transform={`translate(0 ${clef.y})`}>
    {[-2, -1, 0, 1, 2].map(i => <path key={i} d={`M15 ${i * 12} h1170`} className="staff-line" />)}
    <text className="symbol" x="25" y={hand === 'right' ? 12 : -12}>{clef.glyph}</text>
  </g>
}

function position(note: Target) {
  const { pitch, key } = note
  const clef = clefs[key.hand]
  const steps = Math.floor(pitch / 12) * 7 + degree[pitch % 12]! - clef.middle
  const y = clef.y - steps * 6
  const sharp = degree[pitch % 12] === degree[(pitch - 1) % 12]
  return { y, sharp, label: key.label, steps }
}

type Head = ReturnType<typeof position>

function HeadMark({ head, shift, open }: { head: Head, shift: number, open: boolean }) {
  const { sharp, steps, y } = head
  return <g transform={`translate(${shift} ${y})`}>
    {Math.abs(steps) >= 6 && <path d="M-5 0h24" stroke="currentColor"/>}
    <text className="symbol">{open ? '\uE0A3' : '\uE0A4'}</text>
    {sharp && <text className="symbol" x="-14">{'\uE262'}</text>}
  </g>
}

function Stem({ low, high, beats }: { low: Head, high: Head, beats: number }) {
  if (beats >= 3.5) return null
  const up = low.steps + high.steps < 0
  const x = up ? 13.6 : .6
  const y = up ? low.y - 1 : high.y + 1
  const end = up ? high.y - 38 : low.y + 38
  const flag = beats < .42 ? 0xe242 : 0xe240
  return <g>
    <path d={`M${x} ${y}V${end}`} stroke="currentColor" strokeWidth={1.35}/>
    {beats < .85 && <text className="symbol" x={x} y={end}>{String.fromCodePoint(flag + Number(!up))}</text>}
  </g>
}

function Cluster({ notes, x, beat }: { notes: Target[], x: number, beat: number }) {
  const { key, ghost } = notes[0]!
  const heads = notes.map(position).sort((a, b) => a.steps - b.steps)
  const beats = Math.min(...notes.map(n => n.duration)) / beat
  const low = heads[0]!
  const high = heads.at(-1)!
  const labelY = clefs[key.hand].y + 58
  return <g className={key.hand + (ghost ? ' ghost' : '')} transform={`translate(${x} 0)`}>
    <Stem low={low} high={high} beats={beats}/>
    {heads.map((head, i) => <HeadMark head={head} open={beats >= 1.75} key={i}
      shift={heads[i-1]?.steps === head.steps - 1 ? 12 : 0}/>)}
    <text className="notation-key" textAnchor="middle" x="7" y={labelY}>{heads.map(h => h.label).join(' ')}</text>
  </g>
}

function symbols(session: Session, bpm: number) {
  const notes = []
  const first = lowerBound(session.chords, session.time - .45)
  for (let i = first; i < session.chords.length; i++) {
    const chord = session.chords[i]!
    const distance = chord.time - session.time
    if (distance > staffSeconds) break
    const x = 158 + distance * 1000 / staffSeconds
    const visible = [...chord.targets, ...chord.ghosts]
    for (const hand of ['left', 'right']) {
      const group = visible.filter(note => note.key.hand === hand)
      if (group.length) notes.push(<Cluster key={i + hand} notes={group} x={x} beat={60 / bpm}/>)
    }
  }
  return notes
}

export function Staff({ session, bpm }: { session: Session, bpm: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const [span, setSpan] = useState(1200)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSpan(Math.max(420, Math.min(1200, entry!.contentRect.width * 1.2))))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return <svg ref={ref} className="staff" viewBox={`0 0 ${span} 256`} aria-label="Treble and bass staves">
    <Lines hand="right"/><Lines hand="left"/>
    <path d="M147 14v226" stroke="var(--gold)" strokeWidth={2}/>
    {symbols(session, bpm)}
  </svg>
}
