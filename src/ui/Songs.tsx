import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ChevronRight, Search, Trash2, Upload, Hand } from 'lucide-react'
import { findSongs, importSong, openSong, removeSong, savedSongs, type Entry } from '../music/library'
import type { Song } from '../music/midi'
import repertoire from '../repertoire.json'
import type { PanelProps } from './Panels'
import { hands, iconButton } from './Controls'
import type { Hands } from '../music/arrange'
import { collections } from '../music/collections'
import { SongCover } from './SongCover'
import './songs.css'

type Shelf = 'Discover' | 'My library' | 'Included'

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
      <SongCover file={entry.file}/><div><strong>{entry.title}</strong>{entry.composer !== 'My library' && <small>{entry.composer}</small>}</div>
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
    <input type="search" aria-label="Search BitMidi" placeholder="Song or artist" value={query}
      onChange={e => { setQuery(e.target.value); clear() }}/>
    <button className="primary row" aria-label="Search" disabled={!query.trim()}><Search/><span>Search</span></button>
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

function useSongPicker({ player, close, file }: LibraryProps, part: Hands) {
  const request = useRequest()
  function select(song: Song, signal: AbortSignal) {
    if (signal.aborted) return
    player.select(song, part)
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

function useCatalog(props: LibraryProps, part: Hands) {
  const { songs, remove, error } = useLibrary()
  const { run, pending, error: issue, choose, pick, cancel } = useSongPicker(props, part)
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

type Catalog = ReturnType<typeof useCatalog>

type Collection = typeof collections[number]

function CollectionPicker({ selection, change }: { selection: Collection, change: (value: Collection) => void }) {
  return <div className="collection row">
    <select aria-label="Song collection" value={selection.name}
      onChange={e => change(collections[e.target.selectedIndex]!)}>
      {collections.map(group => <option key={group.name}>{group.name}</option>)}
    </select>
    <small>BitMidi · Saves to My library when opened</small>
  </div>
}

function Picks({ current, songs, choose }: Catalog) {
  const active = collections.find(group => group.songs.some(entry => entry.file === current))
  const [selection, change] = useState(active ?? collections[0]!)
  return <>
    <CollectionPicker {...{ selection, change }}/>
    <div className="picks">
      {selection.songs.map(entry => <button className="pick row" key={entry.file}
        onClick={() => choose(songs.find(s => s.file === entry.file) ?? entry)}>
        <SongCover file={entry.file}/>
        <span><strong>{entry.title}</strong><small>{entry.composer} · {entry.length}</small></span>
        {current === entry.file && <Check/>}
      </button>)}
    </div>
  </>
}

function Contents({ catalog, shelf }: { catalog: Catalog, shelf: Shelf }) {
  const { results, current, choose, songs, remove } = catalog
  if (results) return <>
    <p>{results.length ? 'Opening a song saves a copy in your library on this device.' : 'No matches. Try another title or artist.'}</p>
    <SongList {...{ current, choose }} entries={results}/>
  </>
  if (shelf === 'Discover') return <Picks {...catalog}/>
  if (shelf === 'Included') return <SongList {...{ current, choose }} entries={repertoire}/>
  if (!songs.length) return <p>Open a song from BitMidi or drop a MIDI file here to save it in this browser.</p>
  return <SongList {...{ current, choose, remove }} entries={songs}/>
}

type TabsProps = { catalog: Catalog, shelf: Shelf, change: (shelf: Shelf) => void }

function Shelves({ catalog, shelf, change }: TabsProps) {
  const counts = { Discover: '', 'My library': catalog.songs.length, Included: repertoire.length }
  return <div className="shelves row">
    {(Object.keys(counts) as Shelf[]).map(label => <button key={label}
      aria-pressed={!catalog.results && shelf === label} onClick={() => change(label)}>
      {label} <span>{counts[label]}</span>
    </button>)}
  </div>
}

function SongActions({ part, setPart, pick }: { part: Hands, setPart: (part: Hands) => void, pick: Catalog['pick'] }) {
  return <div className="song-actions row">
    <label className="row"><Hand/>
      <select aria-label="Choose your part" value={part} onChange={e => setPart(e.target.value as Hands)}>
        {(Object.keys(hands) as Hands[]).map(key => <option key={key} value={key}>{hands[key]}</option>)}
      </select>
    </label>
    <label className="upload row"><Upload/>Open MIDI<span> or drop a file</span>
      <input type="file" aria-label="Open MIDI file" accept=".mid,.midi" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }}/>
    </label>
  </div>
}

export function Songs(props: LibraryProps) {
  const [part, setPart] = useState<Hands>(props.player.hands)
  const [shelf, setShelf] = useState<Shelf>('Discover')
  const catalog = useCatalog(props, part)
  const { pending, error, pick, search, cancel, setResults } = catalog
  const clear = () => { cancel(); setResults(undefined) }
  const change = (tab: Shelf) => { clear(); setShelf(tab) }
  return <>
    <SearchBox key={'search-' + shelf} onSearch={search} clear={clear}/>
    <Shelves {...{ catalog, shelf, change }}/>
    {pending && <p role="status">{pending}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <div key={catalog.results ? 'results' : shelf} className="catalog"><Contents {...{ catalog, shelf }}/></div>
    <SongActions {...{ part, setPart, pick }}/>
    {!props.player.song.id && <button className="play-freely" onClick={props.close}>Play freely without a song</button>}
  </>
}
