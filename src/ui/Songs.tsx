import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ChevronRight, FileMusic, Search, Trash2, Upload } from 'lucide-react'
import { findSongs, importSong, openSong, rememberSong, removeSong, savedSongs, type Entry } from '../music/library'
import type { Song } from '../music/midi'
import repertoire from '../repertoire.json'
import type { PanelProps } from './Panels'
import { iconButton } from './Controls'

function useLibrary() {
  const [songs, setSongs] = useState<Entry[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    savedSongs().then(setSongs).catch(() => setError('Couldn’t open browser storage. Check site permissions.'))
  }, [])
  async function remove(entry: Entry) {
    if (!window.confirm(`Remove “${entry.title}” from the library on this device?`)) return
    try {
      await removeSong(entry)
      setSongs(list => list.filter(song => song.file !== entry.file))
    } catch { setError('Couldn’t remove this song. Please try again.') }
  }
  return { songs, error, remove }
}

type ListProps = { entries: Entry[], current: string, choose: (entry: Entry) => void, remove?: (entry: Entry) => void }

function SongList({ entries, current, choose, remove }: ListProps) {
  return entries.map(entry => <div className="song row" key={entry.file}>
    <button className="choice row" onClick={() => choose(entry)}>
      <FileMusic/><div><strong>{entry.title}</strong>{entry.composer !== 'My library' && <small>{entry.composer}</small>}</div>
      {current === entry.file ? <Check/> : <ChevronRight/>}
    </button>
    {remove && iconButton(`Remove ${entry.title}`, () => remove(entry), <Trash2/>)}
  </div>)
}

function SearchBox({ onSearch, clear }: { onSearch: (query: string) => void, clear: () => void }) {
  const [query, setQuery] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (query.trim()) onSearch(query.trim())
  }
  return <form className="row search" onSubmit={submit}>
    <input type="search" aria-label="Search BitMidi" placeholder="Search BitMidi" value={query}
      onChange={e => { setQuery(e.target.value); clear() }}/>
    <button className="pill" aria-label="Search" disabled={!query.trim()}><Search/></button>
  </form>
}

type LibraryProps = PanelProps & { file: File | undefined }

function reportError(e: unknown) {
  if (e instanceof TypeError) return 'Connection failed. Try again or open a MIDI file.'
  if (e instanceof DOMException) return 'Couldn’t save this MIDI. Check site storage permissions and available space.'
  return e instanceof Error ? e.message : 'Couldn’t open this song.'
}

function useRequest() {
  const active = useRef<AbortController | null>(null)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  function cancel() {
    active.current?.abort()
    setPending('')
    setError('')
  }
  useEffect(() => () => active.current?.abort(), [])
  async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
    cancel()
    const controller = active.current = new AbortController()
    setPending(label)
    try { await action(controller.signal) }
    catch (e) { if (!controller.signal.aborted) setError(reportError(e)) }
    finally { if (!controller.signal.aborted) setPending('') }
  }
  return { run, error, pending, cancel }
}

function useSongPicker({ player, close, file }: LibraryProps) {
  const request = useRequest()
  function select(song: Song, signal: AbortSignal) {
    if (signal.aborted) return
    player.select(song)
    rememberSong(song)
    close()
  }
  function choose(entry: Entry) {
    void request.run('Opening song…', async signal => {
      select(await openSong(entry, signal), signal)
    })
  }
  function pick(file?: File) {
    if (!file) return
    void request.run('Adding to library…', async signal => select(await importSong(file, signal), signal))
  }
  useEffect(() => pick(file), [file])
  return { ...request, choose, pick }
}

function useCatalog(props: LibraryProps) {
  const { songs, remove, error } = useLibrary()
  const { run, pending, error: issue, choose, pick, cancel } = useSongPicker(props)
  const [results, setResults] = useState<Entry[]>()
  const current = props.player.song.id
  function search(query: string) {
    void run('Searching BitMidi…', async signal => {
      const entries = await findSongs(query, signal)
      if (!signal.aborted) setResults(entries)
    })
  }
  return { songs, remove, error: issue || error, choose, pick, current, results, search, pending, cancel, setResults }
}

export function Songs(props: LibraryProps) {
  const { songs, remove, error, choose, pick, current, results, search, pending, cancel, setResults } = useCatalog(props)
  return <>
    <SearchBox onSearch={search} clear={() => { cancel(); setResults(undefined) }}/>
    <label className="upload row"><Upload/>Open or drop a MIDI file
      <input type="file" aria-label="Open MIDI file" accept=".mid,.midi" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }}/>
    </label>
    {pending && <p role="status">{pending}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {results ? <>
      <h3>BitMidi</h3>{!!results.length && <p>Opening a song saves a copy in your library on this device.</p>}
      {!results.length && <p>No matches. Try another title or composer.</p>}
      <SongList {...{ current, choose }} entries={results}/>
    </> : <>
      {!!songs.length && <><h3>My library</h3><SongList {...{ current, choose, remove }} entries={songs}/></>}
      <h3>Included songs</h3><SongList {...{ current, choose }} entries={repertoire}/>
    </>}
  </>
}
