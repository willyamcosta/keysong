import { Check, Keyboard, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { choices, programName, type Instrument } from '../audio'
import type { Player } from '../music/player'
import { defaults, readBindings } from '../music/bindings'
import { readLayout } from '../vial/import'
import { MusicLayer } from './MusicLayer'
import { Volume, hands, iconButton, modes, type Panel } from './Controls'
import { speedOptions } from '../../config/practice.json'
import type { Role } from '../music/midi'
import './panels.css'

export type PanelProps = { player: Player, close: () => void }
const names = {
  mode: 'Practice mode', hands: 'Choose your part', speed: 'Playback speed',
  sound: 'Instrument', keyboard: 'Keyboard settings', tracks: 'Tracks', songs: 'Songs'
}

export function Dialog({ name, close, children }: { name: Panel, close: () => void, children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const trigger = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])
  return <dialog ref={ref} aria-label={names[name]} onCancel={close} onClick={e => {
    if (e.target === e.currentTarget) close()
  }}>
    <div className="panel">
      <div className="row panel-head"><h2>{names[name]}</h2>{iconButton('Close', close, <X/>)}</div>
      <div className="panel-body">{children}</div>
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
      click={() => { if (mode !== player.mode) player.configure({ mode }); close() }}>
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
    <Volume player={player}/>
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

function LayoutPicker({ player, close }: PanelProps) {
  const [data, setData] = useState<ReturnType<typeof readLayout>>()
  const [index, setIndex] = useState(0)
  const [extension, setExtension] = useState('json')
  const [error, setError] = useState('')
  async function pick(file?: File) {
    if (!file) return
    setError('')
    setData(undefined)
    try {
      setExtension(file.name.toLowerCase().endsWith('.vil') ? 'vil' : 'json')
      setData(readLayout(await file.text()))
      setIndex(0)
    } catch { setError('Choose a VIA .json or Vial .vil keyboard export.') }
  }
  return <>
    <p><Keyboard/> {player.keys === defaults ? 'Standard QWERTY' : 'Imported layout'} · Split 3×5 + 2</p>
    <p>Each column rises three semitones to the right. Move up a row for one semitone. The four thumbs are free.</p>
    <h3>Import a VIA or Vial layout</h3>
    <p>Use a fresh export. Only this tab uses the file. Reload to return to QWERTY.</p>
    <input type="file" aria-label="VIA or Vial layout" accept=".json,.vil" onChange={e => void pick(e.target.files?.[0])}/>
    {error && <p className="error" role="alert">{error}</p>}
    {data && <LayerPreview {...{ data, index, setIndex, player, close }}/>}
    {data && <MusicLayer layout={data} extension={extension}/>}
    {player.keys !== defaults && <button className="pill" onClick={() => { player.configure({ keys: defaults }, true); close() }}>Reset to QWERTY</button>}
  </>
}

type LayerProps = PanelProps & { data: ReturnType<typeof readLayout>, index: number, setIndex: (layer: number) => void }

function LayerPreview({ data, index, setIndex, player, close }: LayerProps) {
  let result
  try {
    const { keys, warnings, count } = readBindings(data, index)
    result = <>
      <p>{count} playable keys</p>
      {warnings.map(w => <p key={w} className="warning">{w}</p>)}
      <button className="primary" onClick={() => { player.configure({ keys }, true); close() }}>Use layer {index}</button>
    </>
  } catch (error) { result = <p className="error">{String(error)}</p> }
  return <div className="preview">
    <label>Layer <select aria-label="Layer" value={index} onChange={e => setIndex(Number(e.target.value))}>
      {data.layers.map((_, i) => <option key={i} value={i}>{i}</option>)}
    </select></label>{result}
  </div>
}

export function Options({ player, close, name }: PanelProps & { name: Exclude<Panel, 'songs'> }) {
  const panels = { mode: ModeList, hands: HandList, sound: SoundList, keyboard: LayoutPicker, tracks: Tracks }
  if (name === 'speed') return speedOptions.map(speed =>
    <Choice active={speed === player.session.speed} key={speed} click={() => { player.setSpeed(speed); close() }}>
      {Math.round(speed * 100)}% · {Math.round(player.song.bpm * speed)} BPM
    </Choice>)
  const Component = panels[name]
  return <Component player={player} close={close}/>
}
