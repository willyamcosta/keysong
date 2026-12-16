import { useEffect, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { restoreSong, restorePart, rememberSong } from './music/library'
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

function usePanels(player: Player) {
  const [panel, setPanel] = useState<Panel | undefined>(player.song.id ? undefined : 'songs')
  const [file, setFile] = useState<File>()
  const open = (name: Panel) => { player.pause(); setPanel(name) }
  const close = () => { setPanel(undefined); setFile(undefined) }
  function drop(e: React.DragEvent) {
    e.preventDefault()
    if (panel && panel !== 'songs') return
    setFile(e.dataTransfer.files[0])
    open('songs')
  }
  return { panel, file, open, close, drop }
}

function App({ player }: { player: Player }) {
  const [view, change] = useState<View>('falling')
  const { panel, file, open, close, drop } = usePanels(player)
  useSyncExternalStore(player.subscribe, player.snapshot)
  const unmapped = useKeyboard(player, !!panel)
  useEffect(() => rememberSong(player.song.id, player.hands), [player.song.id, player.hands])
  return <div className="instrument" onDragOver={e => e.preventDefault()} onDrop={drop}>
    <Header {...{ player, open, unmapped }}/>
    {player.mode !== 'free' && <Timeline player={player}/>}
    <Stage {...{ player, view, open }}/>
    {player.mode === 'timed' && <Score player={player}/>}
    <Footer {...{ player, open, view, change }}/>
    {panel && <Dialog name={panel} close={close}>{panel === 'songs'
      ? <Songs {...{ player, close, file }}/> : <Options {...{ player, close }} name={panel}/>}</Dialog>}
  </div>
}

const root = createRoot(document.getElementById('root')!)
restoreSong().then(song => {
  const player = new Player(song, restorePart())
  const mapping = restoreBindings()
  if (mapping) player.configure(mapping, true)
  root.render(<App player={player}/>)
})
