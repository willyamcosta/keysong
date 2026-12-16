import { type ReactNode } from 'react'
import { readBindings } from '../music/bindings'
import { width, height, type BoundKey } from '../music/board'
import { type LayerChoice } from '../music/savedBindings'

export type LayerControls = { current: BoundKey[], load: (choice: LayerChoice) => void }
type PreviewProps = LayerControls & { layout: unknown, layer: number, children?: ReactNode }
type KeysProps = { keys: BoundKey[], current: BoundKey[], exits: number[] }

function keyName(key: BoundKey) {
  if (!key.code) return 'Unassigned'
  if (key.code.startsWith('Key') || key.code.startsWith('Digit')) return key.label
  return key.label === key.code ? key.label : `${key.code} (${key.label})`
}

function KeyPreview({ keys, current, exits }: KeysProps) {
  return <svg viewBox={`0 0 ${width * 32} ${height * 32}`} className="mini" aria-label="Layout preview">
    {keys.map((key, index) => {
      const exit = exits.includes(key.slot)
      const changed = current[index]?.code !== key.code
      const label = exit ? 'Exit' : key.code ? key.label : ''
      const fill = exit || changed ? 'var(--left)' : key.code ? 'var(--gold)' : 'var(--line)'
      return <g key={key.slot} transform={`translate(${key.x * 32} ${key.y * 32})`}>
        <title>{exit ? 'Exit music layer' : keyName(key)}</title>
        <rect width="29" height="29" rx="5" fill={fill}/>
        <text textAnchor="middle" x="14.5" y="19" fontSize={label.length > 2 ? 9 : 16}>{label}</text>
      </g>
    })}
  </svg>
}

function Differences({ keys, current }: Pick<KeysProps, 'keys' | 'current'>) {
  const changes = keys.flatMap((key, index) => {
    const before = current[index]!
    return before.code === key.code ? [] : [`${keyName(before)} → ${keyName(key)}`]
  })
  if (!changes.length) return null
  return <p className="difference">Compared with the current keys in keysong · {changes.length > 3 ? `${changes.length} changed keys` : changes.join(' · ')}</p>
}

export function LayerPreview({ layout, layer, current, load, children }: PreviewProps) {
  try {
    const { keys, warnings, exits } = readBindings(layout, layer)
    const preview = { keys, current, exits }
    return <>
      <KeyPreview {...preview}/>
      <p>Layer {layer} preview · {keys.filter(k => k.code).length} mapped keys</p>
      <Differences {...preview}/>
      {!children && keys.filter(k => k.exit).map(k =>
        <p key={k.slot}>The marked thumb returns your keyboard to layer {k.exitLayer}.</p>)}
      {warnings.map(w => <p key={w} className="warning">{w}</p>)}
      {children}
      <button className="primary apply" onClick={() => load({ keys, layer })}>Load layer {layer} in editor</button>
    </>
  } catch (error) {
    return <p className="error">{error instanceof Error ? error.message : 'Unreadable layer.'}</p>
  }
}
