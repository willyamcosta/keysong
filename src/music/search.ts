import { searchOrigin } from '../../config/practice.json'
import { searchTimeoutMs, xivRoute } from '../../config/catalog.json'
import { groupMatches, matchingPicks } from './collections'
import { songSource } from './sources'
import { staticSite } from './staticSite'
import type { Entry } from './library'

type Hit = { name: string, downloadUrl: string }
type Page = { entries: Entry[], more: boolean }
export const providers = ['BitMidi', 'XIVMIDI'] as const
export type Provider = typeof providers[number]
export type SearchPage = Page & { next?: Provider[], unavailable?: Provider[] }

function bitMidiTitle(name: string) {
  const title = name.replace(/\.midi?$/i, '')
  try { return decodeURIComponent(title) }
  catch { return title.replace(/%([a-f\d]{2})/gi, (_, code) => String.fromCharCode(parseInt(code, 16))) }
}

async function bitMidi(query: string, signal: AbortSignal, page: number): Promise<Page> {
  const url = new URL('/api/midi/search', searchOrigin)
  url.search = new URLSearchParams({ q: query, page: String(page) }).toString()
  const response = await fetch(url.href, { signal })
  if (!response.ok) throw new Error('BitMidi unavailable')
  const { result } = await response.json() as { result: { results: Hit[], pageTotal?: number } }
  const entries = result.results.map(hit => ({
    title: bitMidiTitle(hit.name), composer: 'From BitMidi', file: searchOrigin + hit.downloadUrl
  })).filter(hit => songSource(hit.file) === 'BitMidi')
  return { entries, more: page + 1 < (result.pageTotal ?? 1) }
}

async function xivMidi(query: string, signal: AbortSignal, page: number): Promise<Page> {
  const params = new URLSearchParams({ q: query, page: String(page + 1) })
  const response = await fetch(xivRoute + '/search?' + params, { signal })
  if (!response.ok) throw new Error('XIVMIDI unavailable')
  const { entries, more } = await response.json() as Page
  return { entries: entries.filter(hit => songSource(hit.file) === 'XIVMIDI'), more }
}

function suggestions(query: string, saved: Entry[], unavailable: Provider[]) {
  const cached = groupMatches(query, saved).matches.map(({ title, composer, file, arrangement }) =>
    ({ title, composer, file, ...(arrangement && { arrangement }) }))
  const available = matchingPicks(query).filter(entry => !unavailable.some(source => songSource(entry.file) === source))
  return new Map([...available, ...cached].map(entry => [entry.file, entry]))
}

function combine(query: string, saved: Entry[], sources: readonly Provider[], results: PromiseSettledResult<Page>[]) {
  const unavailable = sources.filter((_, i) => results[i]?.status === 'rejected')
  const next: Provider[] = []
  const found = query ? suggestions(query, saved, unavailable) : new Map<string, Entry>()
  for (const [i, result] of results.entries()) {
    if (result.status === 'rejected') continue
    if (result.value.more) next.push(sources[i]!)
    for (const entry of result.value.entries) if (!found.has(entry.file)) found.set(entry.file, entry)
  }
  if (!found.size && unavailable.length === sources.length) {
    throw new Error('Connection failed. Try again or open a MIDI file.')
  }
  return { entries: [...found.values()], more: !!next.length, next, unavailable }
}

export async function findPage(
  query: string, signal: AbortSignal, page: number, sources: readonly Provider[] = providers, saved: Entry[] = []
) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(searchTimeoutMs)])
  const search = { BitMidi: bitMidi, XIVMIDI: xivMidi }
  const active = staticSite ? sources.filter(source => source !== 'XIVMIDI') : sources
  const results = await Promise.allSettled(active.map(source => search[source](query, deadline, page)))
  signal.throwIfAborted()
  return combine(page === 0 ? query : '', saved, active, results)
}
