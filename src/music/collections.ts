import discover from '../discover.json'
import { searchOrigin } from '../../config/practice.json'
import type { Entry } from './library'

export const collections = discover.map(({ name, songs, more }) => ({
  name, more, songs: songs.map(song => ({ ...song, file: song.file.startsWith('/uploads/') ? searchOrigin + song.file : song.file }))
}))

export const picks = new Map(collections.flatMap(group => group.songs.map(entry => [entry.file, entry] as const)))

function words(value: string) {
  const lower = value.toLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu, '$1').normalize('NFC')
  return lower.match(/[\p{L}\p{N}]+/gu) ?? []
}

function matchesText(query: string) {
  const terms = words(query)
  return (...fields: string[]) => {
    const tokens = words(fields.join(' '))
    return terms.length > 0 && terms.every(term =>
      tokens.some(token => term.length <= 2 ? token === term : token.includes(term)))
  }
}

export function matchingPicks(query: string) {
  const match = matchesText(query)
  return collections.flatMap(group => group.songs.filter(song =>
    match(group.name, song.title, song.composer, 'tags' in song ? song.tags : '')))
}

export function groupMatches(query: string, entries: Entry[]) {
  const known = new Set(matchingPicks(query).map(song => song.file))
  const match = matchesText(query)
  const matches: Entry[] = []
  const partial: Entry[] = []
  for (const entry of entries) {
    const artist = ['From BitMidi', 'My library'].includes(entry.composer) ? '' : entry.composer
    if (known.has(entry.file) || match(entry.title, artist, entry.arrangement ?? '')) matches.push(entry)
    else partial.push(entry)
  }
  return { matches, partial }
}
