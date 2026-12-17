import { useState } from 'react'
import { ArrowLeftRight, Check, Keyboard, RotateCcw, Undo2, Layers, Upload } from 'lucide-react'
import { isNote, pitchName, type BoundKey } from '../music/board'
import { boardFor, layoutId } from '../music/layoutCodec'
import { pitches } from '../music/remap'
import { EditableBoard } from './EditableBoard'
import { LayoutManager } from './LayoutManager'
import { BoardImport } from './BoardImport'
import { LayerManager, layerLabel } from './LayerManager'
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
      <button className="plain" onClick={() => { draft.reset(); clear(draft.choice.layer === null ? 'Layout restored.' : 'Notes restored. Inputs kept.') }}>
        <RotateCcw/>{draft.choice.layer === null ? 'Reset' : 'Reset notes'}</button>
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
  const start = notes ? 'Drag a gold key or choose two keys to move or swap notes.' : 'Choose a position, then press a key on your keyboard.'
  const next = notes ? 'Select or press the other key, or choose a note.' : 'Press a key to bind it or select another position to swap.'
  return <div className="row instructions">
    {selected && <strong>{selected.label}</strong>}
    {selected && notes && <NoteSelect item={selected} assign={assign}/>}
    <span role="status">{message || (selected ? next : start)}</span>
    {selected && <button className="plain" onClick={() => clear()}>Cancel</button>}
  </div>
}

function BoardSummary({ draft }: { draft: Draft }) {
  const { keys } = draft.choice
  const { matrix } = boardFor(draft.choice)
  const count = keys.filter(isNote).length
  const exit = keys.find(key => key.exit)
  const missing = keys.some(key => !key.code && !key.exit && key.pitch !== null)
  return <div className="board-summary">
    <span>{matrix && `${matrix.matrixRows} × ${matrix.matrixCols} matrix · `}{count} playable keys
      {exit && ' · Exit to layer ' + exit.exitLayer}
      {!!matrix?.thumbs.length && !exit && ' · Thumbs free'}
      {missing && ' · Use Rebind keys for positions marked –'}</span>
    {draft.warning ? <span className="warning" role="alert">{draft.warning}</span>
      : <span className="row"><Check/>Auto-saved in this browser</span>}
  </div>
}

type Page = 'editor' | 'layers' | 'import'
type Nav = { page: Page, open: (page: Page, file?: File) => void }

function Navigation({ page, open }: Nav) {
  return <nav className="board-nav row" aria-label="Keyboard tools">
    <button className="plain" aria-pressed={page === 'editor'} onClick={() => open('editor')}><Keyboard/>Key editor</button>
    <button className="plain" aria-pressed={page === 'layers'} onClick={() => open('layers')}><Layers/>Manage layers</button>
    <button className="plain" aria-pressed={page === 'import'} onClick={() => open('import')}><Upload/>Import layout or matrix</button>
  </nav>
}

function useEditor(draft: Draft) {
  const [state, set] = useState<{ page: Page, file?: File, index: number }>({ page: 'editor', index: 0 })
  const remap = useRemap(draft.choice.keys, keys => draft.change({ ...draft.choice, keys }))
  function open(page: Page, file?: File) {
    if (state.page === 'import' && page === 'import' && !file) return
    remap.clear()
    set(prev => ({ page, index: prev.index + 1, ...(file && { file }) }))
  }
  function drop(e: React.DragEvent) {
    const file = e.dataTransfer.files[0]
    if (!file || /\.midi?$/i.test(file.name)) return
    e.preventDefault()
    e.stopPropagation()
    open('import', file)
  }
  return { ...state, open, drop, remap, finish: () => open('editor') }
}

function EditorPage({ draft, editor }: { draft: Draft, editor: ReturnType<typeof useEditor> }) {
  const { index, page, open, file, remap, finish } = editor
  const upload = (input?: File) => open('import', input)
  if (page === 'import') return <BoardImport key={index} {...{ draft, file, finish }} pick={upload}/>
  if (page === 'layers') return <LayerManager {...{ draft, finish }} upload={upload}/>
  const { keys } = draft.choice
  return <>
    <Toolbar {...{ draft, remap }}/>
    <Instructions remap={remap}/>
    <EditableBoard key={layoutId(draft.choice)} keys={keys} selected={remap.selected} choose={remap.choose}/>
  </>
}

export function KeyboardEditor({ player, close }: PanelProps) {
  const draft = useKeyboardDraft(player)
  const editor = useEditor(draft)
  return <div className="editor" onDrop={editor.drop}>
    {editor.page !== 'import' && <LayoutManager draft={draft} clear={editor.finish}/>}
    <Navigation {...editor}/>
    <EditorPage {...{ draft, editor }}/>
    {editor.page !== 'import' && <div className="row apply-keyboard">
      <BoardSummary draft={draft}/>
      <button className="plain current-layer" onClick={() => editor.open('layers')}><Layers/>{layerLabel(draft.choice)}</button>
      <button className="primary" onClick={close}>Done</button>
    </div>}
  </div>
}
