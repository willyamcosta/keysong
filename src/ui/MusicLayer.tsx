import { useState } from 'react'
import { Download } from 'lucide-react'
import { downloadFile } from './downloadFile'
import { LayerPreview, type LayerControls } from './LayerPreview'
import { generateLayout, type LayerOptions } from '../vial/generate'
import { bindingFor, tapCode } from '../vial/keycodes'
import type { readLayout } from '../vial/import'
import { entryChoices, layerChoices } from '../vial/layerChoices'

type Layout = ReturnType<typeof readLayout>
type FileProps = LayerControls & { layout: Layout, extension: string }
type Entry = ReturnType<typeof entryChoices>[number]
type CreateProps = FileProps & { selected: number, onToggle: (open: boolean) => void }
type Destination = FileProps & { source: number, target: number, choice: Entry }
type ExportProps = Destination & Pick<LayerOptions, 'exitSlot' | 'overrides'>

function Export({ layout, extension, source, target, choice, exitSlot, overrides, ...panel }: ExportProps) {
  try {
    const generated = generateLayout(layout, panel.matrix, {
      sourceLayer: source, musicLayer: target, entrySlot: choice.slot, exitSlot, entryLayer: choice.i, overrides
    })
    const save = () => downloadFile(JSON.stringify(generated, null, 2), 'music-layout.' + extension)
    return <LayerPreview {...panel} layout={generated} layer={target}>
      <p>On layer {choice.i}, press {choice.position} to enter layer {target}.
        {panel.matrix.thumbs.length > 1 && ' Other thumb keys stay blank.'}</p>
      <button className="pill row download" onClick={save}>
        <Download/>Download a new layout
      </button>
      <p>Open the download in VIA or Vial to change your keyboard. Load the matching layer in keysong to play.</p>
    </LayerPreview>
  } catch (error) {
    return <p role="alert" className="warning">{error instanceof Error ? error.message : 'Invalid layout.'}</p>
  }
}

function useDestination({ selected, layout, matrix }: CreateProps) {
  const { slots } = matrix
  const { sources, destinations } = layerChoices(layout.layers, slots)
  const [source, setSource] = useState(sources[0])
  const [target, setTarget] = useState(destinations.includes(selected) ? String(selected) : '')
  const [entry, setEntry] = useState('')
  const choices = source === undefined || !target ? [] : entryChoices(layout.layers, slots, source, Number(target))
  function changeSource(value: string) {
    setSource(Number(value))
    setEntry('')
  }
  function changeTarget(value: string) {
    setTarget(value)
    setEntry('')
  }
  return { source, sources, destinations, changeSource, target, changeTarget, choices, entry, setEntry }
}

function LayerFields(fields: ReturnType<typeof useDestination>) {
  const { source, sources, destinations, changeSource, target, changeTarget, choices, entry, setEntry } = fields
  if (!sources.length) return <p>No typing layer found.</p>
  if (!destinations.length) return <p>No empty destination layer found.</p>
  return <>
    <label>From layer <select value={source} onChange={e => changeSource(e.target.value)}>
      {sources.map(i => <option key={i}>{i}</option>)}
    </select></label>
    <label>Empty layer <select value={target} onChange={e => changeTarget(e.target.value)}>
      <option value="">Choose…</option>{destinations.map(i => <option key={i}>{i}</option>)}
    </select></label>
    {target && <label>Entry key <select disabled={!choices.length} value={entry} onChange={e => setEntry(e.target.value)}>
      <option value="">{choices.length ? 'Choose a free slot…' : 'No free slots'}</option>
      {choices.map(({ i, position }, index) => <option value={index} key={index}>Layer {i} · {position}</option>)}
    </select></label>}
    {target && !entry && <p>{choices.length ? 'Choose a free key on another layer you can already reach.'
      : 'No other nonempty layer has a free key for entering music mode.'}</p>}
  </>
}

type EditProps = ExportProps & { change: (slot: number, code: string) => void }

function Overrides({ source, exitSlot, layout, matrix, overrides, change }: EditProps) {
  const codes = layout.layers[source]!
  const slots = matrix.slots.filter(slot => slot !== exitSlot && !matrix.thumbs.includes(slot))
  return <details className="overrides">
    <summary>Keycode overrides</summary>
    <p>Give duplicate or unsupported keys a unique plain code such as KC_A. Clear an override to restore the original.</p>
    <div>
      {slots.map(slot => <label key={slot}>Slot {slot}
        <input value={overrides[slot] ?? ''} placeholder={tapCode(codes[slot]!)}
          autoComplete="off" spellCheck={false} onChange={e => change(slot, e.target.value.toUpperCase().trim())}/>
      </label>)}
    </div>
  </details>
}

function ExitKey({ props, exit, select }: { props: Destination, exit: string, select: (slot: string) => void }) {
  const { matrix, layout, source } = props
  const slots = matrix.thumbs.length ? matrix.thumbs : matrix.slots
  return <label>Exit key <select value={exit} onChange={e => select(e.target.value)}>
    <option value="">Choose a key…</option>
    {slots.map(slot => {
      const label = bindingFor(tapCode(layout.layers[source]![slot]!))?.label
      return <option key={slot} value={slot}>{label && label + ' · '}Slot {slot}</option>
    })}
  </select></label>
}

function OutputOptions(props: Destination) {
  const { matrix } = props
  const [exit, select] = useState(matrix.thumbs.length ? String(matrix.exitSlot) : '')
  const [values, setValues] = useState<Record<string, string>>({})
  const overrides = Object.fromEntries(Object.entries(values).filter(([key, code]) => key !== exit && code))
  const edit = { ...props, overrides, exitSlot: Number(exit) }
  function change(slot: number, code: string) {
    setValues(previous => ({ ...previous, [slot]: code }))
  }
  return <>
    <ExitKey {...{ props, exit, select }}/>
    {exit && <><Overrides {...edit} change={change}/><Export {...edit}/></>}
  </>
}

function LayerForm(props: CreateProps) {
  const fields = useDestination(props)
  const { source, target, choices, entry } = fields
  const choice = entry ? choices[Number(entry)] : undefined
  return <>
    <LayerFields {...fields}/>
    {choice && source !== undefined && <OutputOptions {...props} source={source} choice={choice} target={Number(target)}/>}
  </>
}

export function MusicLayer(props: CreateProps) {
  return <details className="music-layer" onToggle={e => props.onToggle(e.currentTarget.open)}>
    <summary>Create a music layer</summary>
    <p>Copy your typing layer without tap-hold actions. Nothing is sent to your keyboard.</p>
    <LayerForm {...props} key={props.selected}/>
  </details>
}
