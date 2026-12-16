import { expect, it } from 'vitest'
import { readScores, scoreUrl } from '../server/xivmidi'

const id = 'abcde123-0000-4321-8123-000000000001'
const card = `<div class="file-card">
  <div class="file-card-actions"><a href="/files/${id}">Details</a></div>
  <span class="file-card-title-text">Rock &#x27;n&#x27;  Roll</span>
  <p class="file-card-artist">Artist &amp; friends</p>
  <span class="file-card-instrument">Piano</span>
  <span class="file-card-credit"><a>Arranger</a></span>
</div>`

it('reads the public search page including cards streamed after the main element', () => {
  const page = readScores(`<main><nav class="pagination"><a href="/files?q=test&amp;page=2">Next →</a></nav></main>${card}`, 1)
  expect(page.more).toBe(true)
  expect(page.entries).toEqual([{
    title: "Rock 'n' Roll", composer: 'Artist & friends', arrangement: 'Piano · Arranger',
    file: '/api/xivmidi/files/' + id
  }])
})

it('distinguishes an empty catalog from a failed response and ignores previous pages', () => {
  expect(readScores('<div class="empty-state"></div>', 1)).toEqual({ entries: [], more: false })
  expect(() => readScores('<main>Offline</main>', 1)).toThrow()
  const previous = '<nav class="pagination"><a href="/files?q=test&amp;page=1">Previous</a></nav>'
  expect(readScores(previous + card, 2).more).toBe(false)
  expect(() => readScores(card.replace(id, '../other'), 1)).toThrow()
})

it('accepts only public library searches and exact file IDs on the fixed music host', () => {
  expect(scoreUrl('/search?q=a%26b&page=2')?.href).toBe('https://xivmidi.com/files?q=a%26b&page=2')
  expect(scoreUrl('/files/' + id)?.href).toBe('https://xivmidi.com/downloads/files/' + id)
  for (const path of ['/search?q=', '/search?q=test&page=-1', '/files/other', '/files/' + id + '/more', '//other.com']) {
    expect(scoreUrl(path)).toBeUndefined()
  }
})

it('does not give a transcription website the artist credit', () => {
  const page = readScores(card.replace('Artist &amp; friends', 'Ultimate Guitar Tabs'), 1)
  expect(page.entries[0]?.composer).toBe('')
  expect(page.entries[0]?.arrangement).toContain('Arranger')
})
