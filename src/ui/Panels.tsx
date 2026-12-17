import { Check, X } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { choices, programName, type Instrument } from '../audio'
import type { Player } from '../music/player'
import { KeyboardPanel } from './ImportAction'
import { KeyboardEditor } from './KeyboardEditor'
import { hands, iconButton, modes, type Panel } from './Controls'
import { speedOptions } from '../../config/practice.json'
import type { Role } from '../music/midi'
import './panels.css'

export type PanelProps = { player: Player, close: () => void }
const names = {
  mode: 'Practice mode', hands: 'Choose your part', speed: 'Playback speed',
  sound: 'Instrument', keyboard: 'Keyboard settings', tracks: 'Tracks', songs: 'Songs'
}

function useDialog() {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    if (matchMedia('(pointer: fine)').matches) dialog.querySelector<HTMLInputElement>('input[type=search]')?.focus()
    else dialog.querySelector('h2')?.focus()
    return () => {
      dialog.close()
      trigger?.focus()
    }
  }, [])
  return ref
}

export function Dialog({ name, close, children }: { name: Panel, close: () => void, children: ReactNode }) {
  const ref = useDialog()
  const kind = name === 'songs' ? 'song-picker' : name === 'keyboard' ? 'keyboard-picker' : undefined
  return <dialog className={kind} ref={ref} aria-label={names[name]} onCancel={close} onClick={e => {
    if (e.target === e.currentTarget) close()
  }}>
    <div className="panel">
      <div className="row panel-head"><h2 tabIndex={-1}>{names[name]}</h2>{iconButton('Close', close, <X/>)}</div>
      {name === 'keyboard' ? <KeyboardPanel>{children}</KeyboardPanel> : <div className="panel-body">{children}</div>}
    </div>
  </dialog>
}

type ChoiceProps = { active: boolean, click: () => void, children: ReactNode, detail?: string }

function Choice({ active, click, children, detail }: ChoiceProps) {
  return <button className="choice row" aria-pressed={active} onClick={click}>
    <div><strong className="row">{children}</strong>{detail && <small>{detail}</small>}</div>
    {active && <Check/>}
  </button>
}

function ModeList({ player, close }: PanelProps) {
  return (Object.keys(modes) as Array<keyof typeof modes>).map(mode => {
    const { icon: Icon, label, help } = modes[mode]
    return <Choice key={mode} active={player.mode === mode} detail={help}
      click={() => { if (mode !== player.mode) player.configure({ mode }, true); close() }}>
      <Icon/>{label}
    </Choice>
  })
}

function HandList({ player, close }: PanelProps) {
  const descriptions = {
    both: 'Play the notes for both hands.', left: 'The app plays the right hand.',
    right: 'The app plays the left hand.', listen: 'The app plays every unmuted track.'
  }
  return (Object.keys(hands) as Array<keyof typeof hands>).map(hand =>
    <Choice key={hand} active={player.hands === hand} detail={descriptions[hand]}
      click={() => { player.configure({ hands: hand }, true); close() }}>{hands[hand]}</Choice>)
}

function SoundList({ player, close }: PanelProps) {
  return <>
    <button type="button" className="choice row sustain-setting" role="switch"
      aria-label="Sustain piano keys" aria-checked={player.sustain} onClick={() => player.toggleSustain()}>
      <div><strong>Sustain piano keys</strong>
        <small>{player.sustain ? 'Held keys ring until you lift them.' : 'Held keys fade like an acoustic piano.'}</small>
      </div><span/>
    </button>
    {choices.map(({ value, label }) => <Choice active={player.voice === value} key={value}
      click={() => { player.configure({ voice: value }, true); close() }}>{label}</Choice>)}
    <Choice active={player.voice === 'midi'} detail="Use the General MIDI sounds selected in Tracks."
      click={() => { player.configure({ voice: 'midi' }, true); close() }}>Track sounds</Choice>
  </>
}

function changeProgram(player: Player, index: number, value: string) {
  const programs = [...player.programs]
  programs[index] = value === 'drums' ? value : Number(value)
  player.configure({ programs, voice: 'midi' }, true)
}

function Program({ value, onChange, name }: { value: Instrument, onChange: (value: string) => void, name: string }) {
  return <select aria-label={name} value={value} onChange={e => onChange(e.target.value)}>
    <option value="drums">Drum kit</option>
    {Array.from({ length: 128 }, (_, i) => <option key={i} value={i}>{programName(i)}</option>)}
  </select>
}

function Tracks({ player }: PanelProps) {
  const roles: Record<Role, string> = { split: 'Split by pitch', left: 'Left hand', right: 'Right hand', app: 'App plays', mute: 'Muted' }
  return <>
    <p>Choose who plays each part. Changing an instrument turns on General MIDI track sounds.</p>
    {player.song.parts.map((part, i) => <div className="track" key={i}>
      <strong>{part.name}</strong>
      <div className="row">
        <select aria-label={`Part for track ${i + 1}`} value={player.roles[i]} onChange={e => {
          const next = [...player.roles]
          next[i] = e.target.value as Role
          player.configure({ roles: next }, true)
        }}>{Object.entries(roles).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        <Program value={player.programs[i]!} name={`Sound for track ${i + 1}`} onChange={v => changeProgram(player, i, v)}/>
      </div>
    </div>)}
    {!!player.assisted && <p>The app covers {player.assisted} notes that would need a busy finger or an unavailable key.</p>}
  </>
}

export function Options({ player, close, name }: PanelProps & { name: Exclude<Panel, 'songs'> }) {
  const panels = { mode: ModeList, hands: HandList, sound: SoundList, keyboard: KeyboardEditor, tracks: Tracks }
  if (name === 'speed') return speedOptions.map(speed =>
    <Choice active={speed === player.session.speed} key={speed} click={() => { player.setSpeed(speed); close() }}>
      {Math.round(speed * 100)}% · {Math.round(player.song.bpm * speed)} BPM
    </Choice>)
  const Component = panels[name]
  return <Component player={player} close={close}/>
}
