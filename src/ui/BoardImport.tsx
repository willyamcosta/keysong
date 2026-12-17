import { useEffect, useId, useState } from 'react'
import { Upload } from 'lucide-react'
import { importLayoutFile, type KeyboardChoice } from '../music/layoutCodec'
import { layersOf } from '../music/layerBank'
import { importMatrix, matrixLayouts } from '../music/matrixImport'
import { readLayout } from '../vial/layout'
import type { KeyboardDraft } from './keyboardDraft'
import { uniqueName } from './LayoutManager'
import { LayoutPicker } from './LayoutPicker'
import { ImportAction } from './ImportAction'
import { KeyPreview } from './LayerPreview'

type Props = { draft: KeyboardDraft, finish: () => void }
type Input = ReturnType<typeof parse>

function parse(text: string, name: string) {
  const data = JSON.parse(text)
  const variants = matrixLayouts(data)
  if (variants.length) return { kind: 'matrix' as const, data, variants }
  if (data?.format === 'keysong-1') return { kind: 'layout' as const, source: importLayoutFile(data) }
  if (!data?.layers && !data?.layout) throw new Error('Choose a QMK, VIA, Vial or keysong file.')
  const extension = name.toLowerCase().endsWith('.vil') ? 'vil' : 'json'
  return { kind: 'layers' as const, data: readLayout(text), extension }
}

function useFile(file?: File) {
  const [result, set] = useState<{ input?: Input, error?: string }>({})
  useEffect(() => {
    if (!file) return
    let active = true
    file.text().then(text => {
      if (active) set({ input: parse(text, file.name) })
    }).catch(error => {
      const readable = error instanceof Error && !(error instanceof SyntaxError)
      if (active) set({ error: readable ? error.message : 'Invalid JSON. Choose a keyboard definition or a layout export.' })
    })
    return () => { active = false }
  }, [file])
  return result
}

function SaveLayout({ draft, source, finish }: Props & { source: KeyboardChoice }) {
  const id = useId()
  const [name, rename] = useState(() => uniqueName(draft, source.profile?.name ?? source.board!.name))
  const valid = name.trim() && uniqueName(draft, name.trim()) === name.trim()
  const matrix = source.board?.matrix
  return <form id={id} onSubmit={event => {
    event.preventDefault()
    if (!valid) return
    draft.duplicate(name.trim(), source)
    finish()
  }}>
    <label className="field">Layout name<input required maxLength={64} value={name} onChange={e => rename(e.target.value)}/></label>
    {!valid && <p className="warning">Choose a unique name for this layout.</p>}
    <p>{source.keys.length} keys{matrix && ` · ${matrix.matrixRows} × ${matrix.matrixCols} matrix`} · {layersOf(source).length} saved {source.others?.length ? 'layers' : 'layer'}</p>
    <KeyPreview keys={source.keys} current={source.keys}/>
    <ImportAction><button form={id} className="primary" disabled={!valid}>Save layout</button></ImportAction>
  </form>
}

function Variant({ data, variant, ...props }: Props & { data: unknown, variant: string }) {
  try {
    const board = importMatrix(data, variant)
    return <SaveLayout {...props} source={{ preset: 'custom', board, layer: null, keys: board.keys }}/>
  } catch (error) {
    return <p className="error" role="alert">{error instanceof Error ? error.message : 'Check the keyboard definition.'}</p>
  }
}

function Contents({ input, ...props }: Props & { input: Input }) {
  const [selected, select] = useState('')
  if (input.kind === 'layers') return <LayoutPicker {...props} file={input}/>
  if (input.kind === 'layout') return <SaveLayout {...props} source={input.source}/>
  const variant = selected || input.variants[0]!
  return <>
    {input.variants.length > 1 && <label className="field">Physical layout
      <select value={variant} onChange={e => select(e.target.value)}>
        {input.variants.map(key => <option key={key}>{key}</option>)}
      </select>
    </label>}
    <Variant {...props} key={variant} data={input.data} variant={variant}/>
  </>
}

type UploadProps = Props & { file: File | undefined, pick: (file: File) => void }

export function BoardImport({ file, pick, ...props }: UploadProps) {
  const { input, error } = useFile(file)
  return <div className="keyboard-import">
    <h3>{file ? 'Review import' : 'Choose a keyboard file'}</h3>
    {!file && <p>Import a QMK or VIA keyboard definition for the physical layout, a VIA or Vial export for layers, or a saved keysong layout.</p>}
    <label className="upload row"><Upload/>{file?.name ?? 'Choose a file or drop it here'}
      <input type="file" aria-label="Choose layout or matrix file" accept=".json,.vil" onChange={e => {
        const next = e.target.files?.[0]
        if (next) pick(next)
        e.target.value = ''
      }}/>
    </label>
    {error && <p className="error" role="alert">{error}</p>}
    {input && <Contents {...props} input={input}/>}
  </div>
}
