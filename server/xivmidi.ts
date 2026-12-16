import { parse, type HTMLElement } from 'node-html-parser'
import { scorePath } from '../src/music/sources.ts'
import catalog from '../config/catalog.json' with { type: 'json' }

export function scoreUrl(path: string) {
  if (scorePath.test(path)) return new URL('/downloads' + path, catalog.xivOrigin)
  if (!path.startsWith('/search?')) return undefined
  const params = new URL(path, catalog.xivOrigin).searchParams
  const q = params.get('q')?.trim()
  const page = params.get('page') ?? '1'
  if (!q || q.length > catalog.maxQueryLength || !/^[1-9]\d{0,5}$/.test(page)) return undefined
  const url = new URL('/files', catalog.xivOrigin)
  url.search = new URLSearchParams({ q, page }).toString()
  return url
}

function readArtist(artist = '') {
  if (/^(?:unknown|ultimate guitar tabs|musescore|https?:\/\/.*)$/i.test(artist)) return ''
  return artist
}

function readCard(card: HTMLElement) {
  const field = (name: string) => card.querySelector('.file-card-' + name)?.text.trim().replace(/\s+/g, ' ')
  const path = card.querySelector('.file-card-actions a')?.getAttribute('href')
  const title = field('title-text')
  if (!title || !path || !scorePath.test(path)) return []
  const instruments = card.querySelectorAll('.file-card-instrument')
  const voices = instruments.length > 1 ? 'Ensemble' : field('instrument')
  const arrangement = [voices, field('credit')].filter(Boolean).join(' · ')
  return [{ title, composer: readArtist(field('artist')), file: catalog.xivRoute + path, arrangement }]
}

export function readScores(html: string, page: number) {
  const root = parse(html)
  const entries = root.querySelectorAll('.file-card').flatMap(readCard)
  if (!entries.length && !root.querySelector('.empty-state')) throw new Error('Unrecognized XIVMIDI results')
  const more = root.querySelectorAll('.pagination a').some(link => {
    const href = link.getAttribute('href') ?? ''
    return new URL(href, catalog.xivOrigin).searchParams.get('page') === String(page + 1)
  })
  return { entries, more }
}
