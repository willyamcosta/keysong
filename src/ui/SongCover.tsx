import {
  Activity, Bot, Cherry, Droplet, Earth, FileMusic, FlaskRound, Ghost, HeartCrack,
  MicVocal, Orbit, Shell, Sparkles, Star, Sun, UsersRound, Wind, type LucideIcon
} from 'lucide-react'
import { picks } from '../music/collections'

const covers: Record<string, [LucideIcon, string]> = {
  heart: [HeartCrack, 'coral'], rings: [UsersRound, 'blue'], drip: [Droplet, 'sky'], spiral: [Shell, 'gold'],
  potion: [FlaskRound, 'green'], doll: [Bot, 'rose'], cherry: [Cherry, 'rose'], planet: [Earth, 'green'],
  wind: [Wind, 'green'], ghost: [Ghost, 'blue'], mirror: [Sparkles, 'rose'], orbit: [Orbit, 'sky'],
  mic: [MicVocal, 'coral'], sun: [Sun, 'gold'], pulse: [Activity, 'rose'], star: [Star, 'gold']
}

export function SongCover({ file }: { file: string }) {
  const cover = covers[picks.get(file)?.art ?? '']
  if (!cover) return <FileMusic/>
  const [Icon, tone] = cover
  return <span className={'cover ' + tone} aria-hidden><Icon/></span>
}
