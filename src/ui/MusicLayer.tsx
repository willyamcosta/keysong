import { useState } from 'react'
import { Download } from 'lucide-react'
import { board, slots } from '../music/board'
import { generateLayout } from '../vial/generate'
import type { readLayout } from '../vial/import'
import { bindingFor, tapCode } from '../vial/keycodes'

type Layout = ReturnType<typeof readLayout>
const thumbs = board.filter(k => k.thumb).map(k => k.slot)
const exitSlot = thumbs[0]!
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
      const label = bindingFor(tapCode(source))?.label ?? source
      choices.push({ i, slot, label: `Layer ${i} · slot ${slot} (${label})` })
    }
  }
  return choices
}

type ExportProps = { layout: Layout, musicLayer: number, entrySlot: number, entryLayer: number, extension: string }

function Export({ layout, musicLayer, entrySlot, entryLayer, extension }: ExportProps) {
  try {
    const generated = generateLayout(layout, { slots, thumbs }, {
      sourceLayer, musicLayer, entrySlot, exitSlot, entryLayer, overrides: {}
    })
    return <>
      <p>Layer {musicLayer} gets plain taps from layer 0. Use the outer left thumb to exit. The other three thumbs stay blank.</p>
      <button className="primary row" onClick={() => download(generated, extension)}>
        <Download/>Download a new layout
      </button>
    </>
  } catch (error) {
    return <p className="warning">{error instanceof Error ? error.message : "Invalid layout."} Use the command line tool for keycode overrides.</p>
  }
}

export function MusicLayer({ layout, extension }: { layout: Layout, extension: string }) {
  const [target, setTarget] = useState('')
  const [entry, setEntry] = useState('')
  const empty = layout.layers.flatMap((layer, i) => i && layer.every(k => k === 'KC_NO') ? [i] : [])
  const choices = entryChoices(layout, Number(target))
  const choice = entry ? choices[Number(entry)] : undefined
  return <details>
    <summary>Create a music layer</summary>
    <p>Use a current backup. Review the copy in VIA or Vial before applying it. Nothing is sent to your keyboard.</p>
    {!empty.length ? <p>No empty destination layer found.</p> :
      <label>Empty layer <select value={target} onChange={e => { setTarget(e.target.value); setEntry('') }}>
        <option value="">Choose…</option>{empty.map(i => <option key={i}>{i}</option>)}
      </select></label>}
    {target && <label>Entry key <select value={entry} onChange={e => setEntry(e.target.value)}>
      <option value="">{choices.length ? 'Choose a free slot…' : 'No free slots'}</option>
      {choices.map(({ label }, i) => <option value={i} key={i}>{label}</option>)}
    </select></label>}
    {choice && <Export {...{ layout, extension }} musicLayer={Number(target)} entryLayer={choice.i} entrySlot={choice.slot}/>}
  </details>
}
