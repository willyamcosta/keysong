import { useRef, useState } from 'react'
import { Keyboard, Upload } from 'lucide-react'
import { defaults, readBindings } from '../music/bindings'
import { width, height, type BoundKey } from '../music/board'
import { readLayout } from '../vial/import'
import { MusicLayer } from './MusicLayer'
import type { PanelProps } from './Panels'
import tuning from '../../config/instrument.json'

type Layout = ReturnType<typeof readLayout>
type PreviewProps = PanelProps & { data: Layout }

function KeyPreview({ keys }: { keys: BoundKey[] }) {
  return <svg viewBox={`0 0 ${width * 32} ${height * 32}`} className="mini" aria-label="Layout preview">
    {keys.map(k => <g key={k.slot} transform={`translate(${k.x * 32} ${k.y * 32})`}>
      <rect width="29" height="29" rx="5" fill={k.code ? 'var(--gold)' : 'var(--line)'}/>
      <text textAnchor="middle" x="14.5" y="19" fontSize={k.label.length > 2 ? 9 : 14}>{k.code ? k.label : ''}</text>
    </g>)}
  </svg>
}

function LayerPreview({ data, player, close }: PreviewProps) {
  const [index, setIndex] = useState(0)
  let result
  try {
    const { keys, warnings, count } = readBindings(data, index)
    result = <>
      <KeyPreview keys={keys}/>
      {warnings.map(w => <p key={w} className="warning">{w}</p>)}
      <div className="row"><p>{count} playable keys</p>
        <button className="primary" onClick={() => { player.configure({ keys }, true); close() }}>Use layer {index}</button>
      </div>
    </>
  } catch (error) { result = <p className="error">{error instanceof Error ? error.message : 'Unreadable layer.'}</p> }
  return <div className="preview">
    <label>Layer <select aria-label="Layer" value={index} onChange={e => setIndex(Number(e.target.value))}>
      {data.layers.map((_, i) => <option key={i} value={i}>{i}</option>)}
    </select></label>{result}
  </div>
}

function useLayoutFile() {
  const [file, setFile] = useState<{ data: Layout, extension: string, name: string }>()
  const [error, setError] = useState('')
  const current = useRef<File>(null)
  async function pick(input?: File) {
    if (!input) return
    current.current = input
    setError('')
    setFile(undefined)
    try {
      const data = readLayout(await input.text())
      const extension = input.name.toLowerCase().endsWith('.vil') ? 'vil' : 'json'
      if (current.current === input) setFile({ data, extension, name: input.name })
    } catch {
      if (current.current === input) setError('Choose a VIA .json or Vial .vil keyboard export.')
    }
  }
  return { file, error, pick }
}

export function LayoutPicker({ player, close }: PanelProps) {
  const { file, error, pick } = useLayoutFile()
  return <>
    <p><Keyboard/> {player.keys === defaults ? 'Standard QWERTY' : 'Imported layout'} · Split 3×5 + 2</p>
    <p>Move right {tuning.columnStep} semitones per column and up {tuning.rowStep} per row. The four thumbs are free.</p>
    <h3>Import a VIA or Vial layout</h3>
    <p>Use a fresh export. Only this tab uses the file. Reload to return to QWERTY.</p>
    <label className="upload row"><Upload/>{file?.name ?? 'Choose a keyboard layout'}
      <input type="file" aria-label="VIA or Vial layout" accept=".json,.vil" onChange={e => void pick(e.target.files?.[0])}/>
    </label>
    {error && <p className="error" role="alert">{error}</p>}
    {file && <LayerPreview data={file.data} {...{ player, close }}/>}
    {file && <MusicLayer layout={file.data} extension={file.extension}/>}
    {player.keys !== defaults && <button className="pill" onClick={() => { player.configure({ keys: defaults }, true); close() }}>Reset to QWERTY</button>}
  </>
}
