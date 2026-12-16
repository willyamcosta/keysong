import type { CSSProperties } from 'react'
import { boardSize, isNote, pitchName, type BoundKey } from '../music/board'
import { editable } from '../music/remap'

type BoardProps = { keys: BoundKey[], selected: BoundKey | undefined, choose: (key: BoundKey) => void }

function describe(key: BoundKey) {
  if (key.thumb) return key.exit ? 'Exit to layer ' + key.exitLayer : 'Free thumb'
  if (key.locked) return key.label + ' · Reserved'
  const label = key.code ? key.label : 'Unbound'
  const pitch = key.pitch === null ? 'No note' : pitchName(key.pitch)
  return [label, pitch, key.hand + ' ' + key.finger].join(' · ')
}

function EditableKey({ item, selected, choose }: Omit<BoardProps, 'keys'> & { item: BoundKey }) {
  const { x, y, w = 1, h = 1, exit, pitch, label } = item
  const style = { left: x + 'em', top: y + 'em', width: w + 'em', height: h + 'em',
    '--letters': Math.max(1, label.length) } as CSSProperties
  const name = describe(item)
  return <button type="button" style={style} disabled={!editable(item)} title={name}
    className={'cap' + (isNote(item) ? '' : ' blank')} aria-pressed={selected === item} aria-label={name}
    data-code={item.code} onClick={() => choose(item)}>
    <span><b>{exit ? 'Exit' : label}</b>{pitch !== null && <small>{pitchName(pitch)}</small>}</span>
  </button>
}

export function EditableBoard({ keys, ...props }: BoardProps) {
  const { height, width } = boardSize(keys)
  const style = { '--columns': width, '--rows': height } as CSSProperties
  return <div className="board-scroll" style={style}>
    <div className="board-frame">
      <div className="edit-board" role="group" aria-label="Edit positions">
        {keys.map(item => <EditableKey key={item.slot} item={item} {...props}/>)}
      </div>
    </div>
  </div>
}
