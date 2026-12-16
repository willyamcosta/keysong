import { useState } from 'react'
import { picks } from '../music/collections'

export function SongCover({ file }: { file: string }) {
  const [failed, setFailed] = useState(false)
  const song = picks.get(file)
  if (!song) return null
  if (!song.art || failed) return <span className="cover duration">{song.length}</span>
  return <img className="cover" src={song.art} referrerPolicy="no-referrer" alt=""
    loading="lazy" decoding="async" onError={() => setFailed(true)}/>
}
