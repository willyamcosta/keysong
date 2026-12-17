import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  mergePage, readCatalog, readScroll, saveCatalog, saveScroll, type CatalogState
} from '../music/catalogState'
import { songSource } from '../music/sources'
import { findPage } from '../music/search'
import { importFiles, openSong, removeSong, savedSongs, type ImportReport, type Entry } from '../music/library'
import { openPractice } from '../music/practiceState'
import type { Song } from '../music/midi'
import type { Hands } from '../music/arrange'
import type { PanelProps } from './Panels'

export type LibraryProps = PanelProps & { files: File[] | undefined, notify: (text: string) => void }

function useLibrary() {
  const [songs, setSongs] = useState<Entry[]>()
  const [error, setError] = useState('')
  const [version, update] = useState(0)
  useEffect(() => {
    let active = true
    savedSongs().then(list => { if (active) setSongs(list) }).catch(() => {
      if (active) setError('Couldn’t open browser storage. Check site permissions.')
    })
    return () => { active = false }
  }, [version])
  async function remove(entry: Entry) {
    if (!window.confirm(`Remove “${entry.title}” from the library on this device?`)) return
    try {
      await removeSong(entry)
      setSongs(list => list?.filter(song => song.file !== entry.file))
    } catch { setError('Couldn’t remove this song. Please try again.') }
  }
  return { songs: songs ?? [], ready: !!songs || !!error, error, remove, refresh: () => update(value => value + 1) }
}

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

function useSongPicker({ player, close, notify }: LibraryProps, part: Hands, songs: Entry[]) {
  const request = useRequest()
  const hand = useRef(part)
  useLayoutEffect(() => { hand.current = part }, [part])
  function select(song: Song, signal: AbortSignal, receipt = '') {
    if (signal.aborted) return
    openPractice(player, song, hand.current)
    notify(receipt)
    close()
  }
  function choose(entry: Entry) {
    const saved = songs.find(song => song.file === entry.file)
    void request.run('Opening song…', async signal => select(await openSong(saved ?? entry, signal), signal))
  }
  return { ...request, choose, select }
}

function useImportQueue(run: ReturnType<typeof useRequest>['run']) {
  const queue = useRef<File[] | null>(null)
  function enqueue(files: File[], complete: (result: ImportReport, signal: AbortSignal) => void) {
    if (queue.current) {
      queue.current.push(...files)
      return
    }
    const batch = queue.current = [...files]
    void run('Adding to library…', async signal => {
      try {
        const result = await importFiles(batch, signal)
        if (signal.aborted) return
        if (batch.length === 1 && !result.song) throw new Error(result.failures[0]?.message)
        complete(result, signal)
      } finally { queue.current = null }
    })
  }
  return { enqueue, busy: () => !!queue.current }
}

function useImports(files: File[] | undefined, picker: ReturnType<typeof useSongPicker>, showLibrary: () => void) {
  const [report, setReport] = useState<ImportReport>()
  const { enqueue, busy } = useImportQueue(picker.run)
  function pick(batch: File[]) {
    setReport(undefined)
    enqueue(batch, (result, signal) => {
      if (result.song) return picker.select(result.song, signal, result.added ? 'Saved to My library' : 'Already in My library')
      showLibrary()
      setReport(result)
    })
  }
  useEffect(() => { if (files) pick(files) }, [files])
  function clear() {
    if (!busy()) picker.cancel()
    setReport(undefined)
  }
  return { pick, report, clear }
}

function useStorageWarning(state: CatalogState) {
  const [saved, setSaved] = useState(true)
  useEffect(() => { setSaved(saveCatalog(state)) }, [state])
  return saved ? '' : 'Couldn’t save song picker settings in this browser.'
}

function useSettings(props: LibraryProps) {
  const { song, hands } = props.player
  const [state, set] = useState(() => readCatalog(song.id, hands))
  const warning = useStorageWarning(state)
  const setPart = (part: Hands) => set(prev => ({ ...prev, part }))
  function navigate(next: Partial<CatalogState>) {
    set(prev => ({ ...prev, query: '', result: next.query ? prev.result : null, ...next }))
  }
  return { state, set, navigate, setPart, warning, current: song.id }
}

function catalogSearch(settings: ReturnType<typeof useSettings>, songs: Entry[],
  run: ReturnType<typeof useRequest>['run'], change: (next: Partial<CatalogState>) => void) {
  const { state, set } = settings
  return (query: string, extras = false, append = false) => {
    const last = append ? state.result ?? undefined : undefined
    if (!last) change({ query })
    void run('Searching music…', async signal => {
      const page = await findPage(query, signal, last ? last.page + 1 : 0, last?.next, songs.filter(song => songSource(song.file)))
      if (!signal.aborted) set(prev => ({ ...prev, query, result: mergePage(query, extras, page, last) }))
    })
  }
}

export function useCatalog(props: LibraryProps) {
  const settings = useSettings(props)
  const { state, navigate, setPart, warning, current } = settings
  const { songs, remove, error, ready, refresh } = useLibrary()
  const picker = useSongPicker(props, state.part, songs)
  const { run, pending, error: issue, choose } = picker
  const { report, pick, clear } = useImports(props.files, picker, () => {
    refresh()
    navigate({ shelf: 'My library' })
  })
  function change(next: Partial<CatalogState>) {
    clear()
    navigate(next)
  }
  const search = catalogSearch(settings, songs, run, change)
  return { ...state, songs, remove, error: issue || error || warning, choose, pick, report, current, search, pending, change, setPart, ready }
}

export type Catalog = ReturnType<typeof useCatalog>

function rememberScroll(list: HTMLDivElement, name: string, query: string) {
  const scroller = getComputedStyle(list).overflowY === 'auto' ? list : list.parentElement!
  let offset = readScroll(name, query)
  // The parent opens the modal after its children mount and closes it before they unmount.
  queueMicrotask(() => { if (list.isConnected) scroller.scrollTop = offset })
  const track = () => { offset = scroller.scrollTop }
  const save = () => saveScroll(name, query, scroller.checkVisibility() ? scroller.scrollTop : offset)
  scroller.addEventListener('scroll', track)
  window.addEventListener('pagehide', save)
  return () => {
    scroller.removeEventListener('scroll', track)
    window.removeEventListener('pagehide', save)
    save()
  }
}

export function useCatalogScroll({ shelf, collection, result, ready }: Catalog) {
  const ref = useRef<HTMLDivElement>(null)
  const name = result ? 'results' : shelf === 'Discover' ? collection : shelf
  const query = result?.query ?? ''
  const waiting = name === 'My library' && !ready
  useLayoutEffect(() => {
    if (!waiting) return rememberScroll(ref.current!, name, query)
    return undefined
  }, [name, query, waiting])
  return ref
}
