import { useRef, useState } from 'react'
import { Keyboard, Upload } from 'lucide-react'
import { defaults } from '../music/bindings'
import { geometry } from '../music/geometry'
import { rememberBindings, restoreBindings, suggestedLayer } from '../music/savedBindings'
import { readLayout } from '../vial/import'
import { LayerPreview } from './LayerPreview'
import { MusicLayer } from './MusicLayer'
import type { PanelProps } from './Panels'
import tuning from '../../config/instrument.json'

type UploadFile = { data: ReturnType<typeof readLayout>, extension: string, name: string }

function useLayoutFile() {
  const [file, setFile] = useState<UploadFile>()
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

function FileLayers({ file, ...panel }: PanelProps & { file: UploadFile }) {
  const { data, extension } = file
  const [layer, select] = useState(() => suggestedLayer(data))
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

function ActiveLayout({ player, close }: PanelProps) {
  const [saved, update] = useState(() => !!restoreBindings())
  const [warning, warn] = useState(false)
  function remember(checked: boolean) {
    const { keys, layer } = player
    if (layer === null || !rememberBindings(checked ? { keys, layer } : undefined)) return warn(true)
    update(checked)
  }
  function reset() {
    if (saved && !rememberBindings()) return warn(true)
    player.configure({ keys: defaults, layer: null }, true)
    close()
  }
  return <>
    {player.keys.filter(k => k.exit).map(k =>
      <p key={k.slot}>Press the thumb marked Exit on your keyboard to return to layer {k.exitLayer}.</p>)}
    <label className="remember"><input type="checkbox" checked={saved} onChange={e => remember(e.target.checked)}/>
      Remember keys in this browser</label>
    {warning && <p className="warning" role="alert">Couldn’t update browser storage.</p>}
    <button className="pill reset" onClick={reset}>Reset to QWERTY</button>
  </>
}

export function LayoutPicker(panel: PanelProps) {
  const { file, error, pick } = useLayoutFile()
  const { layer } = panel.player
  const source = layer === null ? 'Standard QWERTY' : 'Layer ' + layer
  return <>
    <p><Keyboard/> {source} active in keysong · {geometry.description}</p>
    {!file && layer !== null && <ActiveLayout {...panel}/>}
    <p>Move right {tuning.columnStep} semitones per column and up {tuning.rowStep} per row. Thumbs play no notes.</p>
    <h3>Import a VIA or Vial layout</h3>
    <p>The file stays in this tab. Only the selected keys and layer number can be remembered.</p>
    <label className="upload row"><Upload/>{file?.name ?? 'Choose a keyboard layout'}
      <input type="file" aria-label="VIA or Vial layout" accept=".json,.vil"
        onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }}/>
    </label>
    {error && <p className="error" role="alert">{error}</p>}
    {file && <FileLayers key={file.name} file={file} {...panel}/>}
  </>
}
