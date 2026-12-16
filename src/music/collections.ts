import discover from '../discover.json'
import { searchOrigin } from '../../config/practice.json'

export const collections = discover.map(({ name, songs }) => ({
  name, songs: songs.map(song => ({ ...song, file: searchOrigin + song.file }))
}))

export function matchingPicks(query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/)
  return collections.flatMap(group => group.songs.filter(song => {
    const fields = [group.name, song.title, song.composer, 'tags' in song ? song.tags : ''].join(' ').toLowerCase()
    return terms.every(term => fields.includes(term))
  }))
}
