import catalog from '../../config/catalog.json' with { type: 'json' }
import practice from '../../config/practice.json' with { type: 'json' }

export const scorePath = /^\/files\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

export function songSource(file: string) {
  if (file.startsWith(catalog.xivRoute) && scorePath.test(file.slice(catalog.xivRoute.length))) return 'XIVMIDI'
  if (file.startsWith(practice.searchOrigin) && /^\/uploads\/\d+\.mid$/i.test(file.slice(practice.searchOrigin.length))) return 'BitMidi'
  return undefined
}
