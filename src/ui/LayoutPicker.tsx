import { useState } from 'react'
import { boardFor, layoutId, layoutName, type KeyboardChoice, type LayerChoice } from '../music/layoutCodec'
import { matrixGrid, matchingBoards } from '../music/matrixSelection'
import { activateLayer, layersOf } from '../music/layerBank'
import { suggestedLayer } from '../music/savedBindings'
import { nativeGrid, type readLayout } from '../vial/layout'
import type { KeyboardDraft } from './keyboardDraft'
import { uniqueName } from './LayoutManager'
import { LayerPreview, type LayerControls } from './LayerPreview'
import { MusicLayer } from './MusicLayer'

export type FirmwareFile = { data: ReturnType<typeof readLayout>, extension: string }
type Picker = { draft: KeyboardDraft, file: FirmwareFile, finish: () => void }

function FileLayers({ file, ...panel }: LayerControls & { file: FirmwareFile }) {
  const { data, extension } = file
  const { slots, thumbs } = panel.matrix
  const [layer, select] = useState(() => suggestedLayer(data, thumbs.length ? thumbs : slots))
  const [creating, create] = useState(false)
  const empty = data.layers[layer]?.every(code => code === 'KC_NO')
  return <>
    {!creating && <div className="preview">
      <label>Layer <select aria-label="Layer" value={layer} onChange={e => select(Number(e.target.value))}>
        {data.layers.map((_, i) => <option key={i} value={i}>{i}</option>)}
      </select></label>
      {empty ? <p>Layer {layer} is empty. Create a music layer below to fill it.</p>
        : <LayerPreview key={layer} {...panel} layout={data} layer={layer}/>}
    </div>}
    <MusicLayer {...panel} layout={data} extension={extension} onToggle={create} selected={empty ? layer : 0}/>
  </>
}

function Review({ draft, file, finish, source }: Picker & { source: KeyboardChoice }) {
  const matrix = boardFor(source).matrix!
  function load(layer: LayerChoice) {
    const existing = layersOf(source).some(item => item.layer === layer.layer)
    if (existing && !window.confirm(`Replace layer ${layer.layer} in “${layoutName(source)}” in this browser?`)) return
    if (source.preset === 'custom' && !source.profile) {
      draft.duplicate(uniqueName(draft, layoutName(source)), activateLayer(source, layer))
    } else draft.load(source, layer)
    finish()
  }
  return <FileLayers {...{ file, matrix, load, keyboard: source }}/>
}

function GridPreview({ columns, ...props }: Picker & { columns: number }) {
  try {
    const board = matrixGrid(props.file.data, columns)
    if (!board) return null
    const name = uniqueName(props.draft, board.name)
    const source: KeyboardChoice = { preset: 'custom', board, keys: board.keys, layer: null }
    return <>
      <p>This creates “{name}” using row order. For the physical shape, import a keyboard definition first.</p>
      <Review {...props} source={source}/>
    </>
  } catch (error) {
    return <p className="error" role="alert">{error instanceof Error ? error.message : 'Check the matrix dimensions.'}</p>
  }
}

function Grid(props: Picker) {
  const { data } = props.file
  const shape = nativeGrid(data)
  const [value, setValue] = useState('')
  return <>
    {!shape && <label className="field">Matrix columns
      <input type="number" min={1} max={data.layers[0]!.length} placeholder="Columns" value={value}
        onChange={e => setValue(e.target.value)}/>
    </label>}
    <GridPreview key={value} {...props} columns={Number(value)}/>
  </>
}

function options(boards: KeyboardChoice[]) {
  return boards.map(item => {
    const { matrixRows, matrixCols } = boardFor(item).matrix!
    return <option key={layoutId(item)} value={layoutId(item)}>{layoutName(item)} · {matrixRows} × {matrixCols}</option>
  })
}

function MatrixSummary({ data, matches }: { data: FirmwareFile['data'], matches: boolean }) {
  const count = data.layers.length
  return <p>{count} {count === 1 ? 'layer' : 'layers'} · {data.layers[0]!.length} slots per layer.
    {matches ? ' Check the wiring before loading.' : ' No saved keyboard or preset matches this matrix.'}</p>
}

export function LayoutPicker(props: Picker) {
  const { draft, file: { data } } = props
  const boards = matchingBoards(data, [...draft.layouts.values()])
  const [id, setId] = useState(boards.includes(draft.choice) ? layoutId(draft.choice) : '')
  const source = boards.find(item => layoutId(item) === id)
  return <div className="firmware">
    <MatrixSummary data={data} matches={!!boards.length}/>
    <label className="field">Keyboard matrix
      <select value={id} onChange={e => setId(e.target.value)}>
        <option value="">Choose a matrix…</option>
        {options(boards)}
        <option value="grid">New grid from this file</option>
      </select>
    </label>
    {!id && <p>{boards.length ? 'Choose your board above, or ' : 'Choose “New grid from this file” or '}
      import the QMK or VIA keyboard definition first.</p>}
    {source && <Review key={id} {...props} source={source}/>}
    {id === 'grid' && <Grid {...props}/>}
  </div>
}
