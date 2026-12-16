import { useState } from 'react'
import { ArrowLeftRight, Cable, Check, Keyboard, RotateCcw, Undo2 } from 'lucide-react'
import { isNote, pitchName, type BoundKey } from '../music/board'
import { presetFor } from '../music/presets'
import { pitches } from '../music/remap'
import { EditableBoard } from './EditableBoard'
import { LayoutManager } from './LayoutManager'
import { LayoutPicker } from './LayoutPicker'
import type { PanelProps } from './Panels'
import { useKeyboardDraft } from './keyboardDraft'
import { useRemap } from './useRemap'
import './editor.css'

type Draft = ReturnType<typeof useKeyboardDraft>
type Remap = ReturnType<typeof useRemap>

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
      <button className="plain" onClick={() => { draft.reset(); clear('Preset restored.') }}>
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

function BoardSummary({ draft }: { draft: Draft }) {
  const { keys, preset, layer, profile } = draft.choice
  const { name, matrix } = presetFor(preset)
  const count = keys.filter(isNote).length
  const thumb = keys.find(key => key.exit)
  const missing = keys.some(key => !key.code && key.pitch !== null)
  return <div className="board-summary">
    <span>{profile && name + ' · '}{layer !== null && 'Layer ' + layer + ' · '}{count} playable keys
      {thumb && ' · Exit thumb returns to layer ' + thumb.exitLayer}
      {matrix && !thumb && ' · Thumbs free'}
      {missing && ' · Use Rebind keys for positions marked –'}</span>
    {draft.warning ? <span className="warning" role="alert">{draft.warning}</span>
      : <span className="row"><Check/>Auto-saved in this browser</span>}
  </div>
}

function SavedLayout({ draft, close, firmware }: { draft: Draft, close: () => void, firmware: () => void }) {
  const { matrix } = presetFor(draft.choice.preset)
  return <div className="row apply-keyboard">
    <BoardSummary draft={draft}/>
    {matrix && <button className="plain" onClick={firmware}><Cable/>VIA / Vial layers</button>}
    <button className="primary" onClick={close}>Done</button>
  </div>
}

export function KeyboardEditor({ player, close }: PanelProps) {
  const draft = useKeyboardDraft(player)
  const [firmware, show] = useState<File | true>()
  const { keys, preset } = draft.choice
  const remap = useRemap(keys, next => draft.change({ ...draft.choice, keys: next }))
  if (firmware) return <LayoutPicker initial={firmware} current={draft.matrix.keys} back={() => show(undefined)}
    load={layer => { draft.load(layer); show(undefined); remap.clear() }}/>
  return <div className="editor">
    <LayoutManager draft={draft} clear={remap.clear} firmware={show}/>
    <Toolbar {...{ draft, remap }}/>
    <Instructions remap={remap}/>
    <EditableBoard key={preset} keys={keys} selected={remap.selected} choose={remap.choose}/>
    <SavedLayout draft={draft} close={close} firmware={() => { remap.clear(); show(true) }}/>
  </div>
}
