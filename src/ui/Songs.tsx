import { Check, ChevronRight, Search, Trash2, Upload, Hand, ArrowLeft, ChevronDown, Download, ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { songSource } from '../music/sources'
import { externalSearch, manualDownload, staticSite } from '../music/staticSite'
import { maxQueryLength } from '../../config/catalog.json'
import type { Entry, ImportReport } from '../music/library'
import repertoire from '../repertoire.json'
import { hands, iconButton } from './Controls'
import type { Hands } from '../music/arrange'
import { collections, groupMatches } from '../music/collections'
import { shelves } from '../music/catalogState'
import { SongCover } from './SongCover'
import { useCatalog, useCatalogScroll, type Catalog, type LibraryProps } from './useCatalog'
import './songs.css'

type ListProps = { entries: Entry[], current: string, choose: (entry: Entry) => void, remove?: (entry: Entry) => void }

type ActionProps = Pick<ListProps, 'choose' | 'current'> & { entry: Entry, featured?: boolean, children: ReactNode }

function SongAction({ entry, choose, current, featured, children }: ActionProps) {
  const style = featured ? 'pick row' : 'choice row'
  const link = !entry.data && manualDownload(entry.file)
  if (link) return <a className={style} href={link} rel="noreferrer" target="_blank"
    aria-label={'Download ' + entry.title + ' from XIVMIDI'}>{children}<Download/></a>
  return <button className={style} onClick={() => choose(entry)}>
    {children}
    {current === entry.file ? <Check/> : !featured && <ChevronRight/>}
  </button>
}

function SongLabel({ entry }: { entry: Entry }) {
  const artist = entry.composer === 'My library' || entry.composer === 'From BitMidi' ? '' : entry.composer
  const credit = [artist, entry.arrangement, songSource(entry.file)].filter(Boolean).join(' · ')
  return <div><strong>{entry.title || 'Untitled MIDI'}</strong>{credit && <small>{credit}</small>}</div>
}

function SongList({ entries, current, choose, remove }: ListProps) {
  return entries.map(entry => <div className="song row" key={entry.file}>
    <SongAction {...{ entry, choose, current }}>
      <SongLabel entry={entry}/>
      <SongCover file={entry.file}/>
    </SongAction>
    {remove && iconButton(`Remove ${entry.title}`, () => remove(entry), <Trash2/>)}
  </div>)
}

function SearchBox({ query, change, search, pending }: Catalog) {
  return <form className="row search" onSubmit={event => {
    event.preventDefault()
    if (query.trim() && !pending) search(query.trim())
  }}>
    <input type="search" aria-label="Search music" maxLength={maxQueryLength} placeholder="Song or artist" value={query}
      onChange={e => change({ query: e.target.value })}/>
    <button className="primary row" aria-label="Search" disabled={!query.trim() || !!pending}>
      <Search/><span>Search</span>
    </button>
  </form>
}

function CollectionPicker({ collection, change, search, pending }: Catalog) {
  const selected = collections.find(group => group.name === collection)!
  return <div className="collection row">
    <select aria-label="Song collection" value={collection}
      onChange={e => change({ collection: e.target.value })}>
      {collections.map(group => <option key={group.name}>{group.name}</option>)}
    </select>
    <div className="row explore">
      {selected.more.length > 1 && <span>More</span>}
      {selected.more.map(query => <button className="row" key={query}
        disabled={!!pending} onClick={() => search(query, true)}>
        <Search/>{selected.more.length === 1 && 'More '}{query}
      </button>)}
    </div>
  </div>
}

function Picks({ current, collection, choose }: Catalog) {
  const selected = collections.find(group => group.name === collection)!
  const download = selected.songs.some(entry => manualDownload(entry.file))
  return <>
    {download && <p>Download a MIDI from XIVMIDI, then drop it here or choose Open MIDI.</p>}
    <div className="picks">
      {selected.songs.map(entry => <SongAction featured key={entry.file} {...{ entry, choose, current }}>
        <SongCover file={entry.file}/>
        <span><strong>{entry.title}</strong><small>{entry.composer}<span className="length"> · {entry.length}</span></small></span>
      </SongAction>)}
    </div>
    <p className="library-hint">{staticSite ? 'Search BitMidi and featured music.' : 'Search BitMidi and XIVMIDI.'}
      {' '}Open a song to save it to My library.</p>
  </>
}

function PartialResults({ catalog, entries }: { catalog: Catalog, entries: Entry[] }) {
  const { current, choose, change, result } = catalog
  if (!entries.length || !result) return null
  const { showPartial = false } = result
  return <>
    <button className="plain partial-results" aria-expanded={showPartial}
      onClick={() => change({ query: catalog.query, result: { ...result, showPartial: !showPartial } })}>
      <ChevronDown/>{entries.length} partial {entries.length === 1 ? 'match' : 'matches'}
    </button>
    {showPartial && <SongList {...{ current, choose, entries }}/>}
  </>
}

function ResultHeader({ catalog, count }: { catalog: Catalog, count: number }) {
  const { shelf, change, result } = catalog
  if (!result) return null
  const { query, unavailable } = result
  return <>
    <div className="row result-summary">
      <button className="row" aria-label={'Back to ' + shelf} onClick={() => change({})}><ArrowLeft/>Back</button>
      <span role="status">{count} {count === 1 ? 'match' : 'matches'}{catalog.query !== query && ' for “' + query + '”'}</span>
    </div>
    {staticSite && <p className="external-search">
      <a href={externalSearch(query)} rel="noreferrer" target="_blank">Search XIVMIDI <ExternalLink/></a>
      Drop a downloaded file here or choose Open MIDI.
    </p>}
    {!!unavailable?.length && <p role="alert" className="warning">
      {unavailable.join(' and ')} unavailable. Search again to retry.
    </p>}
  </>
}

function Results(catalog: Catalog) {
  const { result, current, choose, search, pending } = catalog
  if (!result) return null
  const { query, extras, entries, more } = result
  const { matches, partial } = groupMatches(query, entries)
  return <>
    <ResultHeader catalog={catalog} count={matches.length}/>
    <SongList entries={matches} {...{ current, choose }}/>
    {!matches.length && <p className="no-match">No {more && 'loaded '}results match “{query}”. Try an artist or a different spelling.</p>}
    <PartialResults catalog={catalog} entries={partial}/>
    {more && query === catalog.query && <button className="plain more-results" disabled={!!pending}
      onClick={() => search(query, extras, true)}>Load more results</button>}
  </>
}

function Contents(catalog: Catalog) {
  const { result, current, choose, songs, remove, shelf, ready } = catalog
  if (result) return <Results {...catalog}/>
  if (shelf === 'Discover') return <Picks {...catalog}/>
  if (shelf === 'Included') return <SongList {...{ current, choose }} entries={repertoire}/>
  if (!ready) return <p role="status">Opening library…</p>
  if (!songs.length) return <p>Open an online song or drop a MIDI file here to save it in this browser.</p>
  return <SongList {...{ current, choose, remove }} entries={songs}/>
}

function Shelves({ songs, result, shelf, change }: Catalog) {
  const counts = { Discover: '', 'My library': songs.length, Included: repertoire.length }
  return <div className="shelves row">
    {shelves.map(label => <button key={label}
      aria-pressed={!result && shelf === label} onClick={() => change({ shelf: label })}>
      {label}{label !== 'Discover' && <span>{counts[label]}</span>}
    </button>)}
  </div>
}

function SongActions({ part, setPart, pick }: Catalog) {
  return <div className="song-actions row">
    <label className="row"><Hand/>
      <select aria-label="Choose your part" value={part} onChange={e => setPart(e.target.value as Hands)}>
        {(Object.keys(hands) as Hands[]).map(key => <option key={key} value={key}>{hands[key]}</option>)}
      </select>
    </label>
    <label className="upload row"><Upload/>Open MIDI<span> or drop files</span>
      <input type="file" aria-label="Open MIDI file" accept=".mid,.midi" multiple onChange={e => {
        if (e.target.files?.length) pick(Array.from(e.target.files))
        e.target.value = ''
      }}/>
    </label>
  </div>
}

function ImportSummary({ added, duplicates, failures }: ImportReport) {
  return <div className="import-summary" role="status">
    <strong>{added} added to My library</strong>
    {duplicates > 0 && <span> · {duplicates} already saved</span>}
    {failures.length > 0 && <details open={failures.length === 1}>
      <summary>{failures.length} couldn’t be added</summary>
      {failures.map(({ name, message }, index) => <p key={index}><b>{name}</b> — {message}</p>)}
    </details>}
  </div>
}

export function Songs(props: LibraryProps) {
  const catalog = useCatalog(props)
  const { pending, error, result, shelf, report } = catalog
  const ref = useCatalogScroll(catalog)
  return <>
    <SearchBox {...catalog}/>
    <Shelves {...catalog}/>
    {pending && <span className="catalog-status" role="status">{pending}</span>}
    {error && <p className="error" role="alert">{error}</p>}
    {report && <ImportSummary {...report}/>}
    {shelf === 'Discover' && !result && <CollectionPicker {...catalog}/>}
    <div ref={ref} key={result ? 'results' : shelf} className="catalog"><Contents {...catalog}/></div>
    <SongActions {...catalog}/>
    {!props.player.song.id && <button className="play-freely" onClick={props.close}>Play freely without a song</button>}
  </>
}
