import { songSource } from './sources'
import { providers, type Provider, type SearchPage } from './search'
import type { Hands } from './arrange'
import { collections, groupMatches, matchingPicks, picks } from './collections'
import type { Entry } from './library'

const storage = 'keysong.catalog'
export const shelves = ['Discover', 'My library', 'Included'] as const
export type Shelf = typeof shelves[number]
type Result = SearchPage & { query: string, page: number, extras: boolean, showPartial?: boolean }
export type CatalogState = {
  shelf: Shelf, collection: string, part: Hands, base: Hands, query: string, result: Result | null
}

export function mergePage(query: string, extras: boolean, pageResult: SearchPage, last?: Result): Result {
  const { entries, more, next } = pageResult
  const unavailable = [...new Set([...(last?.unavailable ?? []), ...(pageResult.unavailable ?? [])])]
  const found = new Map(last?.entries.map(item => [item.file, item]))
  const added: Entry[] = []
  for (const entry of entries) {
    if (extras && picks.has(entry.file)) continue
    if (found.has(entry.file)) continue
    found.set(entry.file, entry)
    added.push(entry)
  }
  const page = last ? last.page + 1 : 0
  const onlyPartial = !!last && added.length > 0 && !groupMatches(query, added).matches.length
  const showPartial = onlyPartial || !!last?.showPartial
  return { query, extras, entries: [...found.values()], more, page, showPartial, ...(next && { next }), unavailable }
}

function validEntry(entry: Entry) {
  return typeof entry?.title === 'string' && typeof entry.composer === 'string'
    && (entry.arrangement === undefined || typeof entry.arrangement === 'string')
    && typeof entry.file === 'string' && !!songSource(entry.file)
}

function validProviders(list?: Provider[]) {
  return list === undefined || Array.isArray(list) && list.length <= providers.length
    && list.every(source => providers.includes(source))
}

function upgradeBitMidiResult(result: Result): Result {
  const next: Provider[] = result.more ? ['BitMidi'] : []
  if (result.extras) return { ...result, next }
  const saved = new Set(result.entries.map(entry => entry.file))
  const featured = matchingPicks(result.query).filter(entry => !saved.has(entry.file))
  return { ...result, next, entries: [...featured, ...result.entries] }
}

function validResult(result: Result | null) {
  if (!result || typeof result.query !== 'string' || !result.query.trim()) return null
  if (!Number.isSafeInteger(result.page) || result.page < 0) return null
  if (typeof result.more !== 'boolean' || typeof result.extras !== 'boolean') return null
  if (result.showPartial !== undefined && typeof result.showPartial !== 'boolean') return null
  if (!validProviders(result.next) || !validProviders(result.unavailable)) return null
  if (result.next && result.more !== (result.next.length > 0)) return null
  if (!Array.isArray(result.entries) || !result.entries.every(validEntry)) return null
  return result.next ? result : upgradeBitMidiResult(result)
}

export function readCatalog(song: string, hands: Hands): CatalogState {
  const active = collections.find(group => group.songs.some(entry => entry.file === song))
  const fallback: CatalogState = {
    shelf: 'Discover', collection: (active ?? collections[0]!).name, part: hands, base: hands, query: '', result: null
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storage) ?? 'null') as CatalogState | null
    if (!saved) return fallback
    const parts = ['right', 'left', 'both', 'listen']
    const result = validResult(saved.result)
    return {
      shelf: shelves.includes(saved.shelf) ? saved.shelf : fallback.shelf,
      collection: collections.find(group => group.name === saved.collection)?.name ?? fallback.collection,
      part: hands === saved.base && parts.includes(saved.part) ? saved.part : hands,
      base: hands, query: typeof saved.query === 'string' ? saved.query : result?.query ?? '', result
    }
  } catch { return fallback }
}

export function saveCatalog(state: CatalogState) {
  try {
    const { result } = state
    const entries = result?.entries.map(({ title, composer, file, arrangement }) => ({ title, composer, file, arrangement }))
    localStorage.setItem(storage, JSON.stringify({ ...state, result: result && { ...result, entries } }))
    return true
  } catch { return false }
}

export function readScroll(shelf: string, query: string) {
  try {
    const item = JSON.parse(localStorage.getItem(storage + '.' + shelf) ?? 'null')
    return item?.query === query && Number.isFinite(item.offset) && item.offset > 0 ? Number(item.offset) : 0
  } catch { return 0 }
}

export function saveScroll(shelf: string, query: string, offset: number) {
  try {
    localStorage.setItem(storage + '.' + shelf, JSON.stringify({ query, offset }))
  } catch { /* The catalog still works without local storage. */ }
}
