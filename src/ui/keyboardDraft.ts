import { useState } from 'react'
import { undoLimit } from '../../config/keyboards.json'
import { isNote } from '../music/board'
import type { Player } from '../music/player'
import { initialPreset, presets } from '../music/presets'
import { boardFor } from '../music/layoutCodec'
import { activateLayer } from '../music/layerBank'
import {
  copyLayout, layoutId, rememberBindings, restoreBindings, restoreHistory, savedLayouts,
  type KeyboardChoice, type LayerChoice, type LayoutId
} from '../music/savedBindings'

const unsaved = 'Only in this tab. Export your layout to keep it.'
type State = { choice: KeyboardChoice, history: KeyboardChoice[] }

function boards(player: Player) {
  const choices = new Map<LayoutId, KeyboardChoice>()
  for (const { id, keys } of presets) {
    choices.set(id, restoreBindings(id) ?? { preset: id, keys, layer: null })
  }
  for (const choice of [...savedLayouts(), ...player.customLayouts]) choices.set(layoutId(choice), choice)
  for (const id of choices.keys()) {
    const current = player.keyboardFor(id)
    if (current) choices.set(id, current)
  }
  return choices
}

function useLayouts(player: Player) {
  const [layouts, update] = useState(() => boards(player))
  const [warning, warn] = useState(player.layoutSaved ? '' : unsaved)
  const [history, setHistory] = useState(() => restoreHistory(player.activeLayout))
  const choice = layouts.get(player.activeLayout)!
  function save(next: State, remove?: NonNullable<KeyboardChoice['profile']>) {
    const options = remove ? { history: next.history, remove: remove.id } : { history: next.history }
    const saved = rememberBindings(next.choice, options)
    if (!saved && remove) return warn('Couldn’t delete the layout. Check browser storage.')
    warn(saved ? '' : unsaved)
    const all = new Map(layouts)
    if (remove) all.delete(remove.id)
    update(all.set(layoutId(next.choice), next.choice))
    setHistory(next.history)
    player.setKeyboard(next.choice, remove?.id, saved)
  }
  return { layouts, choice, history, warning, warn, save }
}

type Layouts = ReturnType<typeof useLayouts>

function selectLayout({ choice, layouts, save }: Layouts) {
  function pick(id: LayoutId) {
    const next = layouts.get(id)
    if (next) save({ choice: next, history: restoreHistory(id) })
  }
  function remove() {
    const id = choice.preset === 'custom' ? initialPreset.id : choice.preset
    const base = layouts.get(id)!
    if (choice.profile) save({ choice: base, history: restoreHistory(id) }, choice.profile)
  }
  function duplicate(name: string, source = choice) {
    save({ choice: copyLayout(source, name), history: [] })
  }
  return { pick, remove, duplicate }
}

function editLayout({ choice, history, warn, save }: Layouts) {
  function change(next: KeyboardChoice) {
    if (!next.keys.some(isNote)) return warn('Keep at least one playable key. The last edit was cancelled.')
    if (next === choice) return
    save({ choice: next, history: [...history, choice].slice(-undoLimit) })
  }
  function undo() {
    const last = history.at(-1)
    if (last) save({ choice: { ...last, ...(choice.profile && { profile: choice.profile }) }, history: history.slice(0, -1) })
  }
  function rename(name: string) {
    if (choice.profile) save({ choice: { ...choice, profile: { ...choice.profile, name } }, history })
  }
  const reset = () => change({ ...choice, keys: boardFor(choice).keys })
  return { change, undo, reset, rename }
}

export function useKeyboardDraft(player: Player) {
  const state = useLayouts(player)
  const edit = editLayout(state)
  function load(source: KeyboardChoice, layer: LayerChoice) {
    const next = activateLayer(source, layer)
    if (source === state.choice) return edit.change(next)
    const history = [...restoreHistory(layoutId(source)), source].slice(-undoLimit)
    state.save({ choice: next, history })
  }
  return { ...state, ...selectLayout(state), ...edit, load }
}

export type KeyboardDraft = ReturnType<typeof useKeyboardDraft>
