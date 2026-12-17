import {
  AudioLines, BookOpen, ChevronDown, Columns3, Gauge, Hand, Keyboard, LibraryBig, MousePointerClick,
  Music2, Pause, Piano, Play, RotateCcw, SkipForward, SlidersHorizontal, Timer
} from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { Player } from '../music/player'
import { staticSite } from '../music/staticSite'
import type { View } from '../stage/Stage'
import { choices } from '../audio'
import { Volume } from './Volume'

export type Panel = 'songs' | 'sound' | 'keyboard' | 'tracks' | 'mode' | 'hands' | 'speed'
export type Open = (panel: Panel) => void
type Controls = { player: Player, open: Open }

export const modes = {
  learn: { icon: BookOpen, label: 'Learn', help: 'Press the lit keys when they land. Hold chord keys together. The song waits for you.' },
  timed: { icon: Timer, label: 'Real time', help: 'Play the indicated notes in order after three clicks. Wrong and missed notes lower your score.' },
  tap: { icon: MousePointerClick, label: 'Tap to advance', help: 'Tap any note key to play the next group of notes at your own pace.' },
  free: { icon: AudioLines, label: 'Free play', help: 'Explore the full keyboard without a song or a score.' }
}
export const hands = { both: 'Both hands', left: 'Left hand', right: 'Right hand', listen: 'Listen' }

export function iconButton(title: string, action: () => void, child: ReactNode, style = 'icon') {
  return <button type="button" className={style} title={title} aria-label={title} onClick={action}>
    {child}
  </button>
}

type HeaderProps = Controls & { unmapped: string }

function KeyboardSettings({ player, open, unmapped }: HeaderProps) {
  const { keyboardName, layerName } = player
  const mapping = layerName ? keyboardName + ' · ' + layerName : keyboardName
  return <button className="keymap" data-layered={!!layerName} aria-label="Keyboard settings" onClick={() => open('keyboard')}
    title={'Keyboard settings · ' + mapping}>
    <Keyboard/><span><b>{layerName ? keyboardName : 'Keyboard'}</b><small>{layerName ?? keyboardName}</small></span>
    {unmapped && <strong className="unmapped" role="status">
      <kbd>{unmapped}</kbd> is unassigned in {mapping}. <u>Check keys</u>
    </strong>}
  </button>
}

function Wordmark() {
  const logo = <><img width="35" height="33" src={import.meta.env.BASE_URL + 'mark.svg'} alt=""/>keysong</>
  if (!staticSite) return <div className="wordmark">{logo}</div>
  return <a className="wordmark" href="./about.html" target="_blank" rel="noreferrer"
    aria-label="Keysong source and licenses" title="Source and licenses">{logo}</a>
}

export function Header({ player, open, unmapped, receipt }: HeaderProps & { receipt: string }) {
  const { song, voice } = player
  const sound = voice === 'midi' ? 'Track sounds' : choices.find(c => c.value === voice)?.label
  return <header>
    <div className="row brand">
      <Wordmark/>
      <button className="pill" onClick={() => open('songs')} aria-label="Songs"><LibraryBig/><span>Songs</span></button>
    </div>
    <button className="title" onClick={() => open('songs')} title={song.title}>
      <strong>{song.title}</strong><span role="status" className={receipt ? 'receipt' : ''}>{receipt || song.composer}</span>
    </button>
    <div className="row sound">
      <button className="plain" aria-label="Instrument" title={sound} onClick={() => open('sound')}>
        <Piano/><span>{sound}</span><ChevronDown className="chevron"/>
      </button>
      <Volume player={player}/>
      <KeyboardSettings {...{ player, open, unmapped }}/>
    </div>
  </header>
}

function time(seconds: number) {
  const whole = Math.floor(Math.max(0, seconds))
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}

export function Timeline({ player }: { player: Player }) {
  const { session } = player
  const elapsed = Math.max(0, session.time)
  const fill = elapsed / session.duration * 100
  return <div className="timeline row">
    <time>{time(session.finished ? Math.round(elapsed) : elapsed)}</time>
    <input type="range" min={0} max={session.duration} step="any" aria-label="Song position"
      value={elapsed} aria-valuetext={time(elapsed)} onChange={e => player.seek(e.target.valueAsNumber)}
      style={{ '--fill': fill + '%' } as CSSProperties}/>
    <time>{time(Math.round(session.duration))}</time>
  </div>
}

function Transport({ player }: { player: Player }) {
  const { session, mode } = player
  const tap = mode === 'tap'
  const pause = session.running && !tap
  const label = tap ? 'Advance' : pause ? 'Pause' : 'Play'
  const Icon = tap ? MousePointerClick : pause ? Pause : Play
  return <div className="row transport">
    {iconButton('Restart', () => player.seek(0), <RotateCcw/>)}
    {iconButton(label, () => player.play(), <Icon fill={tap ? 'none' : 'currentColor'}/>, 'play')}
    {iconButton('Next chord', () => player.move(1), <SkipForward fill="currentColor"/>)}
  </div>
}

function Views({ view, change }: { view: View, change: (view: View) => void }) {
  const views = { falling: [Columns3, 'Falling notes'], staff: [Music2, 'Sheet music'], keyboard: [Keyboard, 'Keyboard only'] } as const
  return <div className="row views" role="group" aria-label="View">
    {(Object.keys(views) as View[]).map(key => {
      const [Icon, name] = views[key]
      return <button className="icon" key={key} aria-label={name} title={name} aria-pressed={view === key}
        onClick={() => change(key)}><Icon/></button>
    })}
  </div>
}

type FooterProps = Controls & { view: View, change: (view: View) => void }

function EmptyFooter({ open }: { open: Open }) {
  return <footer className="empty">
    <button className="pill" onClick={() => open('songs')}><LibraryBig/>Choose a song</button>
  </footer>
}

export function Footer({ player, open, view, change }: FooterProps) {
  const { session, mode } = player
  const { icon: Icon, label } = modes[mode]
  if (!player.song.id) return <EmptyFooter open={open}/>
  const song = mode !== 'free'
  return <footer>
    <div className="row practice">
      <button className="pill" aria-label="Practice mode" onClick={() => open('mode')}><Icon/><span>{label}</span><span className="short">{mode === 'tap' ? 'Tap' : label}</span><ChevronDown className="chevron"/></button>
      {song && <button className="plain" aria-label="Speed" onClick={() => open('speed')}><Gauge/>{session.speed * 100}%</button>}
      {song && <button className="plain tracks" title="Tracks" aria-label="Tracks" onClick={() => open('tracks')}>
        <SlidersHorizontal/><span>Tracks</span>
      </button>}
    </div>
    {song && <Transport player={player}/>}
    <div className="row options">
      {song && <button aria-label="Hands" className="plain" onClick={() => open('hands')}><Hand/><span>{hands[player.hands]}</span><span className="short">{hands[player.hands].split(' ')[0]}</span><ChevronDown className="chevron"/></button>}
      {song && <Views view={view} change={change}/>}
    </div>
  </footer>
}

export function Score({ player }: { player: Player }) {
  const { score } = player.session
  return <div className="score" aria-label="Timing score">
    <strong>{score.count ? Math.round(score.points / score.count) + '%' : '—'}</strong>
    <span>{score.hits} / {score.count} hits</span>
  </div>
}
