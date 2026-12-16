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
    {[-2, -1, 0, 1, 2].map(i => <path key={i} d={`M15 ${i * 12} h1170`} stroke="#707275" />)}
    <text className="symbol" x="25" y={hand === 'right' ? 12 : -12}>{clef.glyph}</text>
  </g>
}

function Note({ note, x, labelY, beat }: { note: Target, x: number, labelY: number, beat: number }) {
  const { pitch, key } = note
  const clef = clefs[key.hand]
  const steps = Math.floor(pitch / 12) * 7 + degree[pitch % 12]! - clef.middle
  const y = clef.y - steps * 6
  const sharp = degree[pitch % 12] === degree[(pitch - 1) % 12]
  const ledgers = Math.max(0, Math.floor(Math.abs(steps) / 2) - 2)
  return <g className={key.hand} transform={`translate(${x} 0)`}>
    {Array.from({ length: ledgers }, (_, i) => <path key={i}
      d={`M-5 ${clef.y - Math.sign(steps) * (i + 3) * 12} h24`} stroke="currentColor" />)}
    <text className="symbol" y={y}>{glyph(note.duration / beat, steps >= 0)}</text>
    {sharp && <text className="symbol" x="-14" y={y}>{'\uE262'}</text>}
    <text className="notation-key" textAnchor="middle" x="7" y={labelY}>{key.label}</text>
  </g>
}

function glyph(beats: number, down: boolean) {
  if (beats >= 3.5) return '\uE1D2'
  const up = beats >= 1.75 ? 0xe1d3 : beats >= .85 ? 0xe1d5 : beats >= .42 ? 0xe1d7 : 0xe1d9
  return String.fromCodePoint(up + Number(down))
}

function symbols(session: Session, bpm: number) {
  const notes = []
  const first = lowerBound(session.chords, session.time - .5)
  for (let i = first; i < session.chords.length; i++) {
    const chord = session.chords[i]!
    const distance = chord.time - session.time
    if (distance > staffSeconds) break
    const counts = { left: 0, right: 0 }
    for (const note of chord.targets) {
      const hand = note.key.hand
      const offset = counts[hand]++
      const x = 158 + distance * 1000 / staffSeconds
      notes.push(<Note key={`${i}-${note.key.slot}`} note={note} beat={60 / bpm}
        x={x + offset * 16} labelY={clefs[hand].y + 57} />)
    }
  }
  return notes
}

export function Staff({ session, bpm }: { session: Session, bpm: number }) {
  return <svg className="staff" viewBox="0 0 1200 256" aria-label="Treble and bass staves">
    <Lines hand="right"/><Lines hand="left"/>
    <path d="M147 14v226" stroke="var(--gold)" strokeWidth={2}/>
    {symbols(session, bpm)}
  </svg>
}
