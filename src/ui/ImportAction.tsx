import { createContext, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const ImportTarget = createContext<HTMLDivElement | null>(null)

export function KeyboardPanel({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  return <ImportTarget.Provider value={target}>
    <div className="panel-body">{children}</div>
    <div className="import-actions" ref={setTarget}/>
  </ImportTarget.Provider>
}

export function ImportAction({ children }: { children: ReactNode }) {
  const target = useContext(ImportTarget)
  return target ? createPortal(children, target) : children
}
