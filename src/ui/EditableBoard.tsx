import { useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { boardSize, isNote, pitchName, type BoundKey } from '../music/board'
import { editable } from '../music/remap'

type BoardProps = { keys: BoundKey[], selected: BoundKey | undefined, choose: (key: BoundKey, from?: BoundKey) => void }

function describe(key: BoundKey) {
  if (key.thumb) return key.exit ? 'Exit to layer ' + key.exitLayer : 'Free thumb'
  if (key.locked) return key.label + ' · Reserved'
  const label = key.code ? key.label : 'Unbound'
  const pitch = key.pitch === null ? 'No note' : pitchName(key.pitch)
  return [label, pitch, key.hand + ' ' + key.finger].join(' · ')
}

function startDrag(event: DragEvent, key: BoundKey) {
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('application/x-keysong-slot', String(key.slot))
}

function useDrag(choose: BoardProps['choose']) {
  const from = useRef<BoundKey | null>(null)
  const [over, setOver] = useState<BoundKey>()
  function end() {
    from.current = null
    setOver(undefined)
  }
  return (item: BoundKey) => !editable(item) ? {} : {
    draggable: true,
    'data-over': over === item,
    onDragStart(e: DragEvent) { from.current = item; startDrag(e, item) },
    onDragOver(e: DragEvent) { if (from.current) { e.preventDefault(); setOver(item) } },
    onDragLeave() { if (over === item) setOver(undefined) },
    onDrop() { if (from.current) choose(item, from.current); end() },
    onDragEnd: end
  }
}

type Cap = Omit<BoardProps, 'keys'> & { item: BoundKey, drag: ReturnType<typeof useDrag> }

function EditableKey({ item, selected, choose, drag }: Cap) {
  const { x, y, w = 1, h = 1, exit, pitch, label } = item
  const style = { left: x + 'em', top: y + 'em', width: w + 'em', height: h + 'em',
    '--letters': Math.max(1, label.length) } as CSSProperties
  const name = describe(item)
  return <button type="button" {...drag(item)} style={style} disabled={!editable(item)} title={name}
    className={'cap' + (isNote(item) ? '' : ' blank')} aria-pressed={selected === item} aria-label={name}
    data-code={item.code} onClick={() => choose(item)}>
    <span><b>{exit ? 'Exit' : label}</b>{pitch !== null && <small>{pitchName(pitch)}</small>}</span>
  </button>
}

export function EditableBoard({ keys, ...props }: BoardProps) {
  const drag = useDrag(props.choose)
  const { height, width } = boardSize(keys)
  const style = { '--columns': width, '--rows': height } as CSSProperties
  return <div className="board-scroll" style={style}>
    <div className="board-frame">
      <div className="edit-board" role="group" aria-label="Edit positions">
        {keys.map(item => <EditableKey key={item.slot} item={item} drag={drag} {...props}/>)}
      </div>
    </div>
  </div>
}
