import catalog from '../../config/catalog.json'
import { songSource } from './sources'

export const staticSite = import.meta.env.MODE === 'pages'

export function manualDownload(file: string) {
  if (!staticSite || songSource(file) !== 'XIVMIDI') return
  return catalog.xivOrigin + '/downloads' + file.slice(catalog.xivRoute.length)
}

export function externalSearch(query: string) {
  const url = new URL('/files', catalog.xivOrigin)
  url.searchParams.set('q', query)
  return url.href
}
