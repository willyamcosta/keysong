import { type ReactNode } from 'react'
import { readBindings } from '../music/bindings'
import { boardSize, isNote, type BoundKey } from '../music/board'
import type { BoardMatrix } from '../music/matrixImport'
import type { KeyboardChoice, LayerChoice } from '../music/savedBindings'
import { keysForLayer } from '../music/layerBank'
import { readMatrix } from '../vial/layout'
import { ImportAction } from './ImportAction'
import './layerPreview.css'

export type LayerControls = {
  keyboard: KeyboardChoice
  matrix: BoardMatrix
  load: (choice: LayerChoice) => void
}
type PreviewProps = LayerControls & { layout: unknown, layer: number, children?: ReactNode }

function keyName(key: BoundKey) {
  if (key.exit) return 'Exit to layer ' + key.exitLayer
  if (key.thumb) return 'Free thumb'
  if (key.locked) return 'Reserved'
  if (!key.code) return 'Unassigned'
  return key.label
}

function MiniKey({ item, changed }: { item: BoundKey, changed: boolean }) {
  const { x, y, w = 1, h = 1, exit, slot, label, code } = item
  const width = Math.max(1, 32 * w - 3)
  const height = Math.max(1, 32 * h - 3)
  const text = exit ? 'Exit' : code ? label : ''
  const size = Math.max(1, Math.min(16, height * .65, (width - 3) / (.62 * (text.length || 1))))
  const fill = exit ? 'var(--right)' : changed ? 'var(--left)' : code ? 'var(--gold)' : 'var(--line)'
  return <g transform={`translate(${x * 32} ${y * 32})`}>
    <title>Slot {slot} · {keyName(item)}</title>
    <rect width={width} height={height} rx="5" fill={fill}/>
    <text textAnchor="middle" x={width / 2} y={height / 2 + size * .35} fontSize={size}>{text}</text>
  </g>
}

export function KeyPreview({ keys, current }: { keys: BoundKey[], current: BoundKey[] }) {
  const { width, height } = boardSize(keys)
  const changed = keys.map((key, index) => key.code !== current[index]?.code || !!key.exit !== !!current[index]?.exit)
  const count = changed.filter(Boolean).length
  return <>
    <div className="layer-scroll">
      <svg viewBox={`0 0 ${width * 32} ${height * 32}`} aria-label="Layout preview" className="mini"
        style={{ width: `clamp(${width * 26}px, 100%, ${width * 40}px)` }}>
        {keys.map((item, index) => <MiniKey key={item.slot} item={item} changed={changed[index]!}/>)}
      </svg>
    </div>
    {count > 0 && <p className="difference">{count} {count === 1 ? 'key differs' : 'keys differ'} from the saved keys.</p>}
    {keys.filter(k => k.exit).map(k => <p key={k.slot}>Exit at slot {k.slot} returns to layer {k.exitLayer}.</p>)}
  </>
}

export function LayerPreview({ layout, layer, keyboard, matrix, load, children }: PreviewProps) {
  try {
    const current = keysForLayer(keyboard, layer)
    const { keys, warnings, count } = readBindings(readMatrix(layout, matrix), layer, current)
    const playable = keys.some(isNote)
    return <>
      <p>{matrix.matrixRows} × {matrix.matrixCols} matrix · {count} mapped keys</p>
      <KeyPreview {...{ keys, current }}/>
      {warnings.map(w => <p key={w} className="warning">{w}</p>)}
      {children}
      {playable ? <ImportAction>
        <button className="primary apply" onClick={() => load({ keys, layer })}>Load layer {layer} in editor</button>
      </ImportAction> : <p className="warning">No keys match assigned notes. Move a note to a mapped key first.</p>}
    </>
  } catch (error) {
    return <p className="error" role="alert">{error instanceof Error ? error.message : 'Unreadable layer.'}</p>
  }
}
