import { useState, type DragEvent } from 'react'
import type { Panel } from './Controls'

type Drop = {
  types: readonly string[]
  files: ArrayLike<File>
  items: Iterable<Pick<DataTransferItem, 'kind' | 'getAsFile'>>
}

export function droppedFiles(data: Drop) {
  if (data.types.includes('application/x-keysong-slot')) return
  if (data.files.length) return Array.from(data.files)
  const files: File[] = []
  for (const item of data.items) {
    const file = item.kind === 'file' && item.getAsFile()
    if (file) files.push(file)
  }
  return files
}

export function useMidiDrop(panel: Panel | undefined, receive: (files: File[]) => void) {
  const [dragging, setDragging] = useState(false)
  function onDragOver(event: DragEvent) {
    event.preventDefault()
    if (!event.dataTransfer.types.includes('Files')) return
    event.dataTransfer.dropEffect = 'copy'
    setDragging(panel !== 'keyboard')
  }
  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    const files = droppedFiles(event.dataTransfer)
    if (!files || (panel === 'keyboard' && !files.some(file => /\.midi?$/i.test(file.name)))) return
    receive(files)
  }
  return { onDragOver, onDrop, onDragLeave: () => setDragging(false), 'data-dragging': dragging }
}
