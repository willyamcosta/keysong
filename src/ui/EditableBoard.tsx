import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { boardSize, isNote, pitchName, type BoundKey } from '../music/board'
import { editable } from '../music/remap'
import { KeyLegend } from './KeyLegend'

type BoardProps = { keys: BoundKey[], selected: BoundKey | undefined, choose: (key: BoundKey, from?: BoundKey) => void }

function describe(key: BoundKey) {
  if (key.exit) return 'Exit to layer ' + key.exitLayer
  if (key.thumb) return 'Free thumb'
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
    <span><KeyLegend label={exit ? 'Exit' : label}/>{!exit && pitch !== null && <small>{pitchName(pitch)}</small>}</span>
  </button>
}

function useBoardScroll() {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, set] = useState({ left: false, right: false })
  function measure() {
    const node = ref.current!
    const remaining = node.scrollWidth - node.clientWidth - node.scrollLeft
    set({ left: node.scrollLeft > 1, right: remaining > 1 })
  }
  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure)
    observer.observe(ref.current!)
    observer.observe(ref.current!.firstElementChild!)
    return () => observer.disconnect()
  }, [])
  function pan(direction: number) {
    ref.current!.scrollLeft += direction * ref.current!.clientWidth * .85
    measure()
  }
  return { ref, measure, pan, ...edges }
}

function ScrollKeys({ pan, left, right }: ReturnType<typeof useBoardScroll>) {
  if (!left && !right) return null
  return <div className="row scroll-keys">
    <button className="icon" aria-label="Show keys to the left" disabled={!left}
      onClick={() => pan(-1)}><ChevronLeft/></button>
    <span>Scroll to see more keys</span>
    <button className="icon" aria-label="Show keys to the right" disabled={!right}
      onClick={() => pan(1)}><ChevronRight/></button>
  </div>
}

export function EditableBoard({ keys, ...props }: BoardProps) {
  const drag = useDrag(props.choose)
  const scroll = useBoardScroll()
  const { height, width } = boardSize(keys)
  const style = { '--columns': width, '--rows': height } as CSSProperties
  return <>
    <div className="board-scroll" style={style} ref={scroll.ref} onScroll={scroll.measure}>
      <div className="board-frame">
        <div className="edit-board" role="group" aria-label="Edit positions">
          {keys.map(item => <EditableKey key={item.slot} item={item} drag={drag} {...props}/>)}
        </div>
      </div>
    </div>
    <ScrollKeys {...scroll}/>
  </>
}
