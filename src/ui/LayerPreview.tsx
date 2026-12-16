import { defaults } from '../music/bindings'
import { useState, type ReactNode } from 'react'
import { readBindings } from '../music/bindings'
import { width, height, type BoundKey } from '../music/board'
import { rememberBindings, type LayerChoice } from '../music/savedBindings'
import type { PanelProps } from './Panels'

type PreviewProps = PanelProps & { layout: unknown, layer: number, children?: ReactNode }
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
  return <p className="difference">{changes.length > 3 ? `${changes.length} changed keys` : changes.join(' · ')}</p>
}

function Apply({ player, close, choice, generated }: PanelProps & { choice: LayerChoice, generated: boolean }) {
  const [remember, setRemember] = useState(false)
  const [warning, setWarning] = useState(false)
  function apply() {
    const keyboard = { ...choice, preset: 'ferris' as const }
    player.setKeyboard(keyboard)
    if (!rememberBindings(keyboard, remember)) return setWarning(true)
    close()
  }
  return <>
    <label className="remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/>
      Remember keys in this browser</label>
    <button className="primary apply" onClick={apply}>
      {generated ? 'Use generated layer' : 'Use layer'} {choice.layer}
    </button>
    {warning && <p className="warning" role="alert">Layer {choice.layer} is active in this tab.
      Couldn’t update browser storage. Reloading may restore the previous mapping.</p>}
  </>
}

export function LayerPreview({ layout, layer, player, close, children }: PreviewProps) {
  try {
    const { keys, count, warnings, exits } = readBindings(layout, layer)
    const preview = { keys, current: player.keyboardFor('ferris')?.keys ?? defaults, exits }
    return <>
      <KeyPreview {...preview}/>
      <p>Layer {layer} preview · {count} playable keys</p>
      <Differences {...preview}/>
      {!children && keys.filter(k => k.exit).map(k =>
        <p key={k.slot}>The marked thumb returns your keyboard to layer {k.exitLayer}.</p>)}
      {warnings.map(w => <p key={w} className="warning">{w}</p>)}
      {children}
      <Apply {...{ player, close }} choice={{ keys, layer }} generated={!!children}/>
    </>
  } catch (error) {
    return <p className="error">{error instanceof Error ? error.message : 'Unreadable layer.'}</p>
  }
}
