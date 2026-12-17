import { useEffect, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { restoreSong, restorePart, wasFreePlay } from './music/library'
import { restorePractice, watchPractice } from './music/practiceState'
import { Player } from './music/player'
import { restoreBindings } from './music/savedBindings'
import '@fontsource-variable/dm-sans'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import './style.css'
import { Stage, type View } from './stage/Stage'
import { Header, Footer, Score, Timeline, type Panel } from './ui/Controls'
import { Dialog, Options } from './ui/Panels'
import { Songs } from './ui/Songs'
import { useKeyboard } from './ui/keyboard'
import { useMidiDrop } from './ui/midiDrop'

function usePanels(player: Player) {
  const [panel, setPanel] = useState<Panel | undefined>(() => player.song.id || wasFreePlay() ? undefined : 'songs')
  const [files, setFiles] = useState<File[]>()
  const [receipt, notify] = useState('')
  const open = (name: Panel) => { player.pause(); notify(''); setPanel(name) }
  const close = () => { setPanel(undefined); setFiles(undefined) }
  const drop = useMidiDrop(panel, batch => {
    setFiles(batch)
    open('songs')
  })
  return { panel, files, open, close, drop, receipt, notify }
}

function PracticeSave({ player, view }: { player: Player, view: View }) {
  const [saved, setSaved] = useState(true)
  useEffect(() => watchPractice(player, view, setSaved), [player, view])
  if (saved) return null
  return <small className="save-warning" role="status">Couldn’t save practice progress in this browser.</small>
}

function App({ player, initialView }: { player: Player, initialView: View }) {
  const [view, change] = useState(initialView)
  const { panel, files, open, close, drop, receipt, notify } = usePanels(player)
  useSyncExternalStore(player.subscribe, player.snapshot)
  const unmapped = useKeyboard(player, !!panel)
  const practicing = !!player.song.id || panel !== 'songs'
  return <div className="instrument" {...drop}>
    <Header {...{ player, open, unmapped, receipt }}/>
    {practicing && <PracticeSave {...{ player, view }}/>}
    {player.mode !== 'free' && <Timeline player={player}/>}
    <Stage {...{ player, view, open }}/>
    {player.session.scoring && !player.session.finished && <Score player={player}/>}
    <Footer {...{ player, open, view, change }}/>
    {panel && <Dialog name={panel} close={close}>{panel === 'songs'
      ? <Songs {...{ player, close, files, notify }}/> : <Options {...{ player, close }} name={panel}/>}</Dialog>}
  </div>
}

const root = createRoot(document.getElementById('root')!)
restoreSong().then(song => {
  const player = new Player(song, restorePart())
  const mapping = restoreBindings()
  if (mapping) player.setKeyboard(mapping)
  root.render(<App player={player} initialView={restorePractice(player)}/>)
})
