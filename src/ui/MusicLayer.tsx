import { useState } from 'react'
import { Download } from 'lucide-react'
import { geometry } from '../music/geometry'
import { LayerPreview } from './LayerPreview'
import type { PanelProps } from './Panels'
import { generateLayout } from '../vial/generate'
import type { readLayout } from '../vial/import'
import { bindingFor, tapCode } from '../vial/keycodes'

type Layout = ReturnType<typeof readLayout>
const { slots, exitSlot } = geometry
const sourceLayer = 0

function download(layout: unknown, extension: string) {
  const data = new Blob([JSON.stringify(layout, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'music-layout.' + extension
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function entryChoices(layout: Layout, destination: number) {
  const choices = []
  for (const [i, layer] of layout.layers.entries()) {
    if (i === destination || i === sourceLayer || layer.every(k => k === 'KC_NO')) continue
    for (const slot of slots) {
      if (layer[slot] !== 'KC_NO') continue
      const source = layout.layers[sourceLayer]![slot]!
      const key = bindingFor(tapCode(source))?.label
      const position = key ? `${key} (slot ${slot})` : `slot ${slot}`
      choices.push({ i, slot, position })
    }
  }
  return choices
}

type FileProps = PanelProps & { layout: Layout, extension: string }
type Entry = ReturnType<typeof entryChoices>[number]
type CreateProps = FileProps & { selected: number, onToggle: (open: boolean) => void }

function Export({ layout, extension, target, choice, ...panel }: FileProps & { target: number, choice: Entry }) {
  try {
    const generated = generateLayout(layout, geometry, {
      sourceLayer, musicLayer: target, entrySlot: choice.slot, exitSlot, entryLayer: choice.i, overrides: {}
    })
    return <LayerPreview {...panel} layout={generated} layer={target}>
      <p>Switch to layer {choice.i} as usual, then press {choice.position}.
        Press the thumb marked Exit to return to layer 0. Other thumbs stay blank.</p>
      <button className="pill row download" onClick={() => download(generated, extension)}>
        <Download/>Download a new layout
      </button>
      <p>Load the download in VIA or Vial for your keyboard. Use the button below to match keysong to it.</p>
    </LayerPreview>
  } catch (error) {
    return <p className="warning">{error instanceof Error ? error.message : 'Invalid layout.'} Use the command line tool for keycode overrides.</p>
  }
}

function useDestination({ selected, onToggle, layout }: CreateProps) {
  const [target, setTarget] = useState('')
  const [entry, setEntry] = useState('')
  const choices = entryChoices(layout, Number(target))
  function changeTarget(value: string) {
    setTarget(value)
    setEntry('')
  }
  function toggle(open: boolean) {
    if (open && selected) changeTarget(String(selected))
    onToggle(open)
  }
  return { target, changeTarget, choices, entry, setEntry, toggle }
}

export function MusicLayer(props: CreateProps) {
  const { target, changeTarget, choices, entry, setEntry, toggle } = useDestination(props)
  const empty = props.layout.layers.flatMap((layer, i) => i && layer.every(k => k === 'KC_NO') ? [i] : [])
  const choice = entry ? choices[Number(entry)] : undefined
  return <details onToggle={e => toggle(e.currentTarget.open)}>
    <summary>Create a music layer</summary>
    <p>Copy plain keys from layer {sourceLayer} to a new layer. Nothing is sent to your keyboard.</p>
    {!empty.length ? <p>No empty destination layer found.</p> :
      <label>Empty layer <select value={target} onChange={e => changeTarget(e.target.value)}>
        <option value="">Choose…</option>{empty.map(i => <option key={i}>{i}</option>)}
      </select></label>}
    {target && <label>Entry key <select value={entry} onChange={e => setEntry(e.target.value)}>
      <option value="">{choices.length ? 'Choose a free slot…' : 'No free slots'}</option>
      {choices.map(({ i, position }, index) => <option value={index} key={index}>Layer {i} · {position}</option>)}
    </select></label>}
    {choice && <Export {...props} choice={choice} target={Number(target)}/>}
  </details>
}
