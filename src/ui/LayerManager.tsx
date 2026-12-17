import { useState, type FormEvent } from 'react'
import { Check, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { activateLayer, layersOf, newLayer, removeLayer, renameLayer } from '../music/layerBank'
import { layoutName, type LayerState } from '../music/layoutCodec'
import { isNote } from '../music/board'
import { iconButton } from './Controls'
import type { KeyboardDraft } from './keyboardDraft'

type Props = { draft: KeyboardDraft, upload: () => void, finish: () => void }
type Action = { layer: LayerState | 'new' }
type FormProps = Action & Pick<Props, 'draft'> & { close: () => void }

export function layerLabel({ title, layer }: LayerState) {
  if (typeof layer === 'string') return title!
  const label = layer === null ? 'Default' : 'Layer ' + layer
  return title ? label + ' · ' + title : label
}

function LayerHeading({ draft, edit }: { draft: KeyboardDraft, edit: Action | undefined }) {
  const board = layoutName(draft.choice)
  if (!edit) return <>
    <h3>Layers for {board}</h3>
    <p>Select a layer to use its keys. New layers copy the active keys. Switching here only affects keysong.</p>
  </>
  if (edit.layer === 'new') return <>
    <h3>New layer for {board}</h3>
    <p>This copies the keys from {layerLabel(draft.choice)}.</p>
  </>
  return <>
    <h3>Rename {layerLabel(edit.layer)}</h3>
    <p>This changes the layer name in keysong only.</p>
  </>
}

function LayerForm({ draft, layer, close }: FormProps) {
  const [name, set] = useState(layer === 'new' ? '' : layer.title ?? '')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    if (layer === 'new') draft.change(newLayer(draft.choice, name))
    else draft.change(renameLayer(draft.choice, layer.layer, name))
    close()
  }
  return <form className="layout-name row" onSubmit={submit}>
    <input required autoFocus aria-label="Layer name" maxLength={64} placeholder="Layer name" value={name} onChange={e => set(e.target.value)}/>
    <button className="plain" type="button" onClick={close}>Cancel</button>
    <button className="primary" disabled={!name.trim()}>{layer === 'new' ? 'Create layer' : 'Rename'}</button>
  </form>
}

function LayerRow({ draft, item, edit }: { draft: KeyboardDraft, item: LayerState, edit: () => void }) {
  const label = layerLabel(item)
  const active = draft.choice.layer === item.layer
  function remove() {
    if (item.layer === null || !window.confirm(`Remove “${label}” from this layout in keysong?`)) return
    draft.change(removeLayer(draft.choice, item.layer))
  }
  return <div className="row saved-layer">
    <button className="choice row" aria-pressed={active} onClick={() => {
      if (!active) draft.change(activateLayer(draft.choice, item))
    }}>
      <div><strong>{label}</strong><small>{typeof item.layer === 'string' && 'Local · '}{item.keys.filter(isNote).length} playable keys</small></div>
      {active && <Check/>}
    </button>
    {iconButton('Rename ' + label, edit, <Pencil/>)}
    {item.layer !== null && layersOf(draft.choice).length > 1 && iconButton('Delete ' + label, remove, <Trash2/>)}
  </div>
}

export function LayerManager({ draft, upload, finish }: Props) {
  const [edit, set] = useState<Action>()
  const list = layersOf(draft.choice)
  return <div className="layer-manager">
    <LayerHeading draft={draft} edit={edit}/>
    {edit ? <LayerForm draft={draft} {...edit} close={() => set(undefined)}/> : <>
      <div className="row layer-actions">
        <button className="pill" onClick={() => set({ layer: 'new' })}><Plus/>New layer</button>
        <button className="plain" onClick={() => upload()}><Upload/>Import VIA / Vial</button>
      </div>
      {list.map(item => <LayerRow key={String(item.layer)} {...{ draft, item }} edit={() => set({ layer: item })}/>)}
      <button className="primary" onClick={finish}>Edit active layer</button>
    </>}
  </div>
}
