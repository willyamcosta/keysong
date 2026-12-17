import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import './keyLegend.css'

const arrows = new Map([['←', ArrowLeft], ['→', ArrowRight], ['↑', ArrowUp], ['↓', ArrowDown]])

// Center each mark on the capital letters without shifting the pitch below it.
export const legendOffsets = new Map([
  [',', '-.32em'], ['.', '-.26em'], [';', '-.15em'], [':', '-.08em'],
  ["'", '.28em'], ['"', '.28em'], ['`', '.3em'], ['-', '-.06em'], ['=', '-.07em']
])

export function KeyLegend({ label }: { label: string }) {
  const Arrow = arrows.get(label)
  if (Arrow) return <b className="key-arrow"><i>{label}</i><Arrow aria-hidden/></b>
  return <b style={{ top: legendOffsets.get(label) }}>{label}</b>
}
