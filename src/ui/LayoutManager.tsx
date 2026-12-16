import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CopyPlus, Download, Pencil, Trash2, Upload } from 'lucide-react'
import { layoutId, exportLayoutFile, importLayoutFile, type LayoutId } from '../music/savedBindings'
import { presetFor, presets } from '../music/presets'
import type { KeyboardDraft } from './keyboardDraft'
import { downloadFile } from './downloadFile'

type Manager = { draft: KeyboardDraft, clear: (message?: string) => void, firmware: (file: File) => void }
type Action = 'rename' | 'copy'
type Editor = Omit<Manager, 'firmware'> & { action: Action, finish: () => void }

function existingNames(draft: KeyboardDraft) {
  return new Set([...draft.layouts.values()].map(item =>
    (item.profile?.name ?? presetFor(item.preset).name).toLowerCase()))
}

function uniqueName(draft: KeyboardDraft, name: string) {
  const names = existingNames(draft)
  let result = name
  for (let n = 2; names.has(result.toLowerCase()); n++) {
    const suffix = ' (' + n + ')'
    result = name.slice(0, 64 - suffix.length) + suffix
  }
  return result
}

function useLayoutName({ draft, action, finish, clear }: Editor) {
  const { profile, preset } = draft.choice
  const source = profile?.name ?? presetFor(preset).name
  const rename = action === 'rename'
  const [name, setName] = useState(() => rename ? source : uniqueName(draft, source))
  const conflict = existingNames(draft).has(name.trim().toLowerCase())
  function submit(event: FormEvent) {
    event.preventDefault()
    if (conflict || !name.trim()) return
    if (rename) draft.rename(name.trim())
    else draft.duplicate(name.trim())
    clear(rename ? 'Layout renamed.' : 'Now editing your copy.')
    finish()
  }
  return { name, setName, source, rename, submit, conflict }
}

function NameEditor(props: Editor) {
  const { name, setName, source, rename, submit, conflict } = useLayoutName(props)
  const { finish } = props
  return <form className="layout-name row" onSubmit={submit} onKeyDown={e => {
    if (e.key === 'Escape') { e.preventDefault(); finish() }
  }}>
    <input required autoFocus aria-label="Layout name" maxLength={64} onFocus={e => e.target.select()}
      placeholder={rename ? 'Layout name' : 'Name your copy'} value={name} onChange={e => setName(e.target.value)}/>
    {conflict && name !== source && <span className="warning">Name in use</span>}
    <button type="button" className="plain" onClick={finish}>Cancel</button>
    <button className="primary" disabled={conflict || !name.trim()}>{rename ? 'Rename' : 'Create copy'}</button>
  </form>
}

function LayoutSelect({ draft, clear }: Omit<Manager, 'firmware'>) {
  const custom = [...draft.layouts.values()].flatMap(item => item.profile ?? [])
  const value = layoutId(draft.choice)
  return <label className="row layout-select">Layout
    <select aria-label="Layout" value={value} onChange={e => { clear(); draft.pick(e.target.value as LayoutId) }}>
      {!!custom.length && <optgroup label="My layouts">
        {custom.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </optgroup>}
      <optgroup label="Presets">
        {presets.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </optgroup>
    </select>
  </label>
}

function useImportLayout({ draft, clear, firmware }: Manager) {
  const latest = useRef<File>(null)
  useEffect(() => () => { latest.current = null }, [draft.choice])
  async function read(file?: File) {
    if (!file) return
    latest.current = file
    clear()
    try {
      const data = JSON.parse(await file.text())
      if (latest.current !== file) return
      if (data?.layers || data?.layout) return firmware(file)
      const source = importLayoutFile(data)
      draft.duplicate(uniqueName(draft, source.profile.name), source)
      clear('Imported as a new layout.')
    } catch {
      if (latest.current === file) draft.warn('Can’t open this layout. Choose a keysong JSON, VIA JSON or Vial .vil file.')
    }
  }
  return read
}

function ImportLayout(props: Manager) {
  const read = useImportLayout(props)
  return <label className="plain layout-import" title="Import a keysong layout or review a VIA or Vial export"><Upload/>Import
    <input type="file" aria-label="Import layout" accept=".json,.vil" onChange={e => {
      void read(e.target.files?.[0]); e.target.value = ''
    }}/>
  </label>
}

function ManageCopy({ draft, clear, edit }: Omit<Manager, 'firmware'> & { edit: (action: Action) => void }) {
  const { profile } = draft.choice
  if (!profile) return null
  function remove() {
    if (!window.confirm('Delete “' + profile!.name + '” from this browser? The preset will stay available.')) return
    draft.remove()
    clear()
  }
  return <>
    <button className="plain" onClick={() => edit('rename')}><Pencil/>Rename</button>
    <button className="plain delete-layout" onClick={remove}><Trash2/>Delete</button>
  </>
}

export function LayoutManager(props: Manager) {
  const [action, setAction] = useState<Action>()
  const { draft, clear } = props
  function edit(next: Action) { clear(); setAction(next) }
  if (action) return <NameEditor {...{ draft, clear, action }} finish={() => setAction(undefined)}/>
  return <div className="row layout-tools">
    <LayoutSelect {...{ draft, clear }}/>
    <div className="row">
      <button className="plain" onClick={() => edit('copy')}><CopyPlus/>New copy</button>
      <ManageCopy {...{ draft, clear, edit }}/>
    </div>
    <div className="row transfers">
      <ImportLayout {...props}/>
      <button className="plain" onClick={() => downloadFile(exportLayoutFile(draft.choice), 'keysong-layout.json')}>
        <Download/>Export</button>
    </div>
  </div>
}
