import { useState } from 'react'
import { Download } from 'lucide-react'
import { geometry } from '../music/geometry'
import { LayerPreview } from './LayerPreview'
import type { PanelProps } from './Panels'
import { generateLayout } from '../vial/generate'
import type { readLayout } from '../vial/import'
import { entryChoices, layerChoices } from '../vial/layerChoices'

type Layout = ReturnType<typeof readLayout>
const { slots, exitSlot } = geometry

function download(layout: unknown, extension: string) {
  const data = new Blob([JSON.stringify(layout, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'music-layout.' + extension
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type FileProps = PanelProps & { layout: Layout, extension: string }
type Entry = ReturnType<typeof entryChoices>[number]
type CreateProps = FileProps & { selected: number, onToggle: (open: boolean) => void }
type ExportProps = FileProps & { sourceLayer: number, target: number, choice: Entry }

function Export({ layout, extension, sourceLayer, target, choice, ...panel }: ExportProps) {
  try {
    const generated = generateLayout(layout, geometry, {
      sourceLayer, musicLayer: target, entrySlot: choice.slot, exitSlot, entryLayer: choice.i, overrides: {}
    })
    return <LayerPreview {...panel} layout={generated} layer={target}>
      <p>Switch to layer {choice.i} as usual, then press {choice.position}.
        Press the thumb marked Exit to return to layer {sourceLayer}. Other thumbs stay blank.</p>
      <button className="pill row download" onClick={() => download(generated, extension)}>
        <Download/>Download a new layout
      </button>
      <p>Load the download in VIA or Vial for your keyboard. Use the button below to match keysong to it.</p>
    </LayerPreview>
  } catch (error) {
    return <p className="warning">{error instanceof Error ? error.message : 'Invalid layout.'} Use the command line tool for keycode overrides.</p>
  }
}

function useDestination({ selected, layout }: CreateProps) {
  const { sources, destinations } = layerChoices(layout.layers, slots)
  const [source, setSource] = useState(sources[0])
  const [target, setTarget] = useState(selected ? String(selected) : '')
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

function LayerForm(props: CreateProps) {
  const fields = useDestination(props)
  const { source, target, choices, entry } = fields
  const choice = entry ? choices[Number(entry)] : undefined
  return <>
    <LayerFields {...fields}/>
    {choice && source !== undefined && <Export {...props} sourceLayer={source} choice={choice} target={Number(target)}/>}
  </>
}

export function MusicLayer(props: CreateProps) {
  return <details onToggle={e => props.onToggle(e.currentTarget.open)}>
    <summary>Create a music layer</summary>
    <p>Copy your typing layer without tap-hold actions. Nothing is sent to your keyboard.</p>
    <LayerForm {...props} key={props.selected}/>
  </details>
}
