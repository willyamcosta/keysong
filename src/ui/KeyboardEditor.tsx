import { useState } from 'react'
import { ArrowLeftRight, Cable, Keyboard, RotateCcw, Undo2 } from 'lucide-react'
import { isNote, pitchName, type BoundKey } from '../music/board'
import { presets, type PresetId } from '../music/presets'
import { pitches } from '../music/remap'
import { EditableBoard } from './EditableBoard'
import { LayoutPicker } from './LayoutPicker'
import type { PanelProps } from './Panels'
import { useKeyboardDraft } from './keyboardDraft'
import { useRemap } from './useRemap'
import './editor.css'

type Draft = ReturnType<typeof useKeyboardDraft>
type Remap = ReturnType<typeof useRemap>

function PresetList({ current, pick }: { current: PresetId, pick: (id: PresetId) => void }) {
  return <div className="presets" role="group" aria-label="Keyboard preset">
    {presets.map(({ id, name }) => <button key={id} aria-pressed={id === current}
      onClick={() => pick(id)}>{name}</button>)}
  </div>
}

function Toolbar({ remap, draft }: { remap: Remap, draft: Draft }) {
  const { mode, switchMode, clear } = remap
  return <div className="row edit-toolbar">
    <div className="row modes" role="group" aria-label="Edit mode">
      <button className="plain" aria-pressed={mode === 'notes'} onClick={() => switchMode('notes')}>
        <ArrowLeftRight/>Move notes</button>
      <button className="plain" aria-pressed={mode === 'inputs'} onClick={() => switchMode('inputs')}>
        <Keyboard/>Rebind keys</button>
    </div>
    <div className="row">
      <button className="plain" disabled={!draft.history.length} onClick={() => { draft.undo(); clear('Edit undone.') }}>
        <Undo2/>Undo</button>
      <button className="plain" onClick={() => { draft.reset(); clear('Preset restored. Apply to use it.') }}>
        <RotateCcw/>Reset</button>
    </div>
  </div>
}

function NoteSelect({ item, assign }: { item: BoundKey, assign: Remap['assign'] }) {
  return <select aria-label={'Note on ' + item.label} value={item.pitch ?? ''}
    onChange={e => assign(e.target.value === '' ? null : Number(e.target.value))}>
    <option value="">Off</option>
    {pitches.map(note => <option value={note} key={note}>{pitchName(note)}</option>)}
  </select>
}

function Instructions({ remap }: { remap: Remap }) {
  const { mode, selected, message, assign, clear } = remap
  const notes = mode === 'notes'
  const start = notes ? 'Drag a gold key or choose two keys to move or swap notes.' : 'Choose a position, then press the key your keyboard sends.'
  const next = notes ? 'Click or press the other key, or choose a note.' : 'Press the key to bind, or click another position to swap.'
  return <div className="row instructions">
    {selected && <strong>{selected.label}</strong>}
    {selected && notes && <NoteSelect item={selected} assign={assign}/>}
    <span role="status">{message || (selected ? next : start)}</span>
    {selected && <button className="plain" onClick={() => clear()}>Cancel</button>}
  </div>
}

function BoardSummary({ draft, firmware }: { draft: Draft, firmware: () => void }) {
  const { keys, preset, layer } = draft.choice
  const count = keys.filter(isNote).length
  const thumb = keys.find(key => key.exit)
  const missing = keys.some(key => !key.code && key.pitch !== null)
  return <div className="row board-summary">
    <span>{layer !== null && 'Layer ' + layer + ' · '}{count} playable keys
      {thumb && ' · Exit thumb returns to layer ' + thumb.exitLayer}
      {preset === 'ferris' && !thumb && ' · Thumbs free'}
      {missing && ' · Use Rebind keys for positions marked –'}</span>
    {preset === 'ferris' && <button className="plain" onClick={firmware}><Cable/>VIA / Vial layers</button>}
  </div>
}

function ApplyKeyboard({ draft, close }: { draft: Draft, close: () => void }) {
  const [warning, warn] = useState(false)
  return <>
    {warning && <p role="alert" className="warning">Applied in this tab. Couldn’t update browser storage.</p>}
    <div className="row apply-keyboard">
      <label className="remember"><input type="checkbox" checked={draft.remember}
        onChange={e => draft.patch({ remember: e.target.checked })}/>Remember this keyboard in this browser</label>
      <button className="primary" disabled={!draft.choice.keys.some(isNote)}
        onClick={() => draft.apply() ? close() : warn(true)}>Apply keyboard</button>
    </div>
  </>
}

export function KeyboardEditor({ player, close }: PanelProps) {
  const draft = useKeyboardDraft(player)
  const [firmware, show] = useState(false)
  const { keys, preset } = draft.choice
  const remap = useRemap(keys, next => draft.change({ ...draft.choice, keys: next }))
  if (firmware) return <LayoutPicker current={keys} back={() => show(false)}
    load={layer => { draft.load(layer); show(false); remap.clear('Layer loaded. Review the keys, then apply.') }}/>
  return <div className="editor">
    <PresetList current={preset} pick={id => { remap.clear(); draft.pick(id) }}/>
    <Toolbar {...{ draft, remap }}/>
    <Instructions remap={remap}/>
    <EditableBoard key={preset} keys={keys} selected={remap.selected} choose={remap.choose}/>
    <BoardSummary draft={draft} firmware={() => { remap.clear(); show(true) }}/>
    <ApplyKeyboard draft={draft} close={close}/>
  </div>
}
