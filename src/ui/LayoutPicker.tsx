import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Upload } from 'lucide-react'
import { matrixPreset } from '../music/presets'
import { suggestedLayer } from '../music/savedBindings'
import { geometry } from '../music/geometry'
import { readMatrix } from '../vial/layout'
import { LayerPreview, type LayerControls } from './LayerPreview'
import { MusicLayer } from './MusicLayer'

type UploadFile = { data: ReturnType<typeof readMatrix>, extension: string, name: string }

async function upload(input: File) {
  const data = readMatrix(await input.text(), geometry)
  const extension = input.name.toLowerCase().endsWith('.vil') ? 'vil' : 'json'
  return { data, extension, name: input.name }
}

function useLayoutFile(initial: File | true) {
  const [file, setFile] = useState<UploadFile>()
  const [error, setError] = useState('')
  const current = useRef<File>(null)
  async function pick(input?: File) {
    if (!input) return
    current.current = input
    setError('')
    setFile(undefined)
    try {
      const file = await upload(input)
      if (current.current === input) setFile(file)
    } catch (error) {
      const message = error instanceof Error && !(error instanceof SyntaxError) ? error.message : 'Choose a VIA .json or Vial .vil export.'
      if (current.current === input) setError(message)
    }
  }
  useEffect(() => { if (initial !== true) void pick(initial) }, [initial])
  return { file, error, pick }
}

function FileLayers({ file, ...panel }: LayerControls & { file: UploadFile }) {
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

export function LayoutPicker({ initial, back, ...panel }: LayerControls & { initial: File | true, back: () => void }) {
  const { file, error, pick } = useLayoutFile(initial)
  return <div className="firmware">
    <button className="plain" onClick={back}><ArrowLeft/>Back to editor</button>
    <h3>{matrixPreset.name} · VIA / Vial</h3>
    <p>Home-row modifiers can delay or replace notes. Load an existing plain layer, or create one from a fresh export.</p>
    <p>Keysong saves the selected keys locally. Only VIA or Vial can apply a file to your keyboard.</p>
    <label className="upload row"><Upload/>{file?.name ?? 'Choose a keyboard layout'}
      <input type="file" aria-label="VIA or Vial layout" accept=".json,.vil"
        onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }}/>
    </label>
    {error && <p className="error" role="alert">{error}</p>}
    {file && <FileLayers key={file.name} file={file} {...panel}/>}
  </div>
}
