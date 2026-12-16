import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { collections, groupMatches } from '../src/music/collections'
import { readCatalog, saveCatalog, readScroll, saveScroll, mergePage, type CatalogState } from '../src/music/catalogState'

const first = collections[0]!.songs[0]!
const second = collections[1]!.songs[0]!
const values = new Map<string, string>()

beforeEach(() => {
  values.clear()
  vi.stubGlobal('localStorage', { getItem: values.get.bind(values), setItem: values.set.bind(values) })
})

afterEach(() => { vi.unstubAllGlobals() })

it('remembers the shelf, collection and pending hand until practice changes', () => {
  const initial = readCatalog(second.file, 'right')
  expect(initial.collection).toBe(collections[1]!.name)
  const changed: CatalogState = { ...initial, part: 'left', shelf: 'My library' }
  saveCatalog(changed)
  expect(readCatalog(first.file, 'right')).toEqual(changed)
  expect(readCatalog(first.file, 'both').part).toBe('both')
})

it('keeps searches across reloads without storing song data or remote URLs from other sources', () => {
  const entry = { ...first, data: new ArrayBuffer(12) }
  const result = mergePage('songs', false, { entries: [entry], more: true })
  saveCatalog({ ...readCatalog('', 'both'), result })
  const stored = [...values.values()][0]!
  expect(stored).not.toContain('"data"')
  expect(readCatalog('', 'both').result?.entries[0]?.file).toBe(first.file)
  values.set([...values.keys()][0]!, stored.replace(first.file, 'https://example.org/other.mid'))
  expect(readCatalog('', 'both').result).toBeNull()
})

it('adds more results without repeating the featured arrangements or earlier pages', () => {
  const extra = { ...first, file: first.file + '1' }
  const other = { ...second, file: second.file + '2' }
  const initial = mergePage('songs', true, { entries: [first, extra], more: true })
  expect(initial.entries).toEqual([extra])
  const next = mergePage('songs', true, { entries: [second, extra, other], more: false }, initial)
  expect(next.entries).toEqual([extra, other])
  expect(next.page).toBe(1)
  expect(next.more).toBe(false)
})

it('opens safe defaults when settings are unavailable or damaged', () => {
  saveCatalog(readCatalog('', 'listen'))
  values.set([...values.keys()][0]!, '{')
  expect(readCatalog('', 'left').shelf).toBe('Discover')
  vi.stubGlobal('localStorage', undefined)
  expect(saveCatalog(readCatalog('', 'right'))).toBe(false)
})

it('uses source images or MIDI durations for featured music and no invented art on other entries', () => {
  const artwork = collections.flatMap(group => group.songs.map(entry => entry.art))
  expect(artwork.every(url => url === null || /^https:\/\//.test(url))).toBe(true)
  expect(collections.every(group => group.more.length > 0)).toBe(true)
})

it('retains unfinished searches and ignores invalid queries', () => {
  const initial = readCatalog('', 'right')
  saveCatalog({ ...initial, query: 'unfinished search' })
  expect(readCatalog('', 'right').query).toBe('unfinished search')
  values.set([...values.keys()][0]!, '{"query":99}')
  expect(readCatalog('', 'right').query).toBe('')
})

it('returns to the last scroll position of each shelf and ignores obsolete results', () => {
  saveScroll('My library', '', 430)
  saveScroll('results', 'Radiohead', 260)
  expect(readScroll('My library', '')).toBe(430)
  expect(readScroll('results', 'Radiohead')).toBe(260)
  expect(readScroll('results', 'Vocaloid')).toBe(0)
  expect(readScroll('Included', '')).toBe(0)
})

it('keeps partial BitMidi hits out of the main results for longer queries', () => {
  const entry = (title: string) => ({ title, file: title, composer: 'From BitMidi' })
  const loose = entry('Uragiri wa Boku no Namae wo Shitteiru')
  const other = entry('Boku-tachi')
  const hit = entry('Boku_No-Sensou')
  expect(groupMatches('Boku no Sensou', [loose, other])).toEqual({ matches: [], partial: [loose, other] })
  expect(groupMatches('Boku no Sensou', [loose, hit])).toEqual({ matches: [hit], partial: [loose] })
  expect(groupMatches('my war', [entry('War Pigs')]).matches).toHaveLength(0)
})

it('checks known titles, artists and tags without treating service labels as music', () => {
  const hit = { ...first, title: 'Love Is War' }
  const other = { title: 'Pokémon Center', file: 'local', composer: 'From BitMidi' }
  expect(groupMatches('Hatsune Miku', [hit]).matches).toEqual([hit])
  expect(groupMatches('Pokemon', [other]).matches).toEqual([other])
  expect(groupMatches('BitMidi', [other]).matches).toEqual([])
})

it('finds alternate titles and keeps arrangements, credit and provider paging across refresh', () => {
  const song = collections.find(shelf => shelf.name === 'Anime')!.songs[0]!
  for (const query of ['僕の戦争', 'My War', 'Boku no Sensō', 'Shinsei Kamattechan']) {
    expect(groupMatches(query, [song]).matches).toEqual([song])
  }
  const result = mergePage('my war', false, { entries: [song], more: true, next: ['XIVMIDI'] })
  saveCatalog({ ...readCatalog('', 'right'), result })
  const restored = readCatalog('', 'right').result!
  expect(restored.next).toEqual(['XIVMIDI'])
  expect(restored.entries[0]).toMatchObject({ file: song.file, arrangement: 'Piano · Nozomi Tenma' })
})

it('matches a remote artist even when the title omits their name', () => {
  const entry = { title: 'Get Lucky', composer: 'Daft Punk', file: 'score' }
  expect(groupMatches('Daft Punk', [entry]).matches).toEqual([entry])
})

it('shows new rows when another page brings only partial matches', () => {
  const hit = { title: 'Attack on Titan', composer: '', file: 'https://bitmidi.com/uploads/123.mid' }
  const partial = { ...hit, title: 'Attack', file: 'https://bitmidi.com/uploads/124.mid' }
  const start = mergePage('Attack on Titan', false, { entries: [hit], more: true })
  expect(start.showPartial).toBe(false)
  const next = mergePage('Attack on Titan', false, { entries: [hit, partial], more: false }, start)
  expect(next.showPartial).toBe(true)
})

it('keeps a pending search separate from the last results after a refresh', () => {
  const result = mergePage('old', false, { entries: [first], more: true })
  saveCatalog({ ...readCatalog('', 'right'), query: 'new', result })
  const restored = readCatalog('', 'right')
  expect(restored.query).toBe('new')
  expect(restored.result?.query).toBe('old')
})

it('only continues BitMidi when reopening a search saved before additional providers', () => {
  const result = mergePage('old', false, { entries: [first], more: true })
  saveCatalog({ ...readCatalog('', 'right'), query: 'old', result })
  expect(readCatalog('', 'right').result?.next).toEqual(['BitMidi'])
})

it('finds newly featured arrangements in a saved BitMidi-only search without losing its older hits', () => {
  const query = 'Boku no Sensou'
  const old = { ...first, title: 'Boku-tachi' }
  const result = mergePage(query, false, { entries: [old], more: false })
  saveCatalog({ ...readCatalog('', 'right'), query, result })
  const restored = readCatalog('', 'right').result!
  const { matches, partial } = groupMatches(query, restored.entries)
  expect(matches.map(hit => hit.title)).toEqual([query])
  expect(partial.map(hit => hit.file)).toEqual([old.file])
  expect(restored.next).toEqual([])
})
