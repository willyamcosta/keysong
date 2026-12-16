import { useState } from 'react'
import type { Player } from '../music/player'
import { presetFor, type PresetId } from '../music/presets'
import { rememberBindings, restoreBindings, type KeyboardChoice, type LayerChoice } from '../music/savedBindings'

type Draft = { choice: KeyboardChoice, history: KeyboardChoice[], remember: boolean }
type Drafts = Partial<Record<PresetId, Draft>>

function original(preset: PresetId): KeyboardChoice {
  return { preset, keys: presetFor(preset).keys, layer: null }
}

function initial(player: Player, preset: PresetId): Draft {
  const saved = restoreBindings(preset)
  const choice = player.keyboardFor(preset) ?? saved ?? original(preset)
  return { choice, history: [], remember: !!saved }
}

function useDrafts(player: Player) {
  const [id, select] = useState(player.preset)
  const [drafts, update] = useState<Drafts>(() => ({ [id]: initial(player, id) }))
  const draft = drafts[id]!
  function pick(preset: PresetId) {
    if (!drafts[preset]) update({ ...drafts, [preset]: initial(player, preset) })
    select(preset)
  }
  function patch(change: Partial<Draft>) {
    update({ ...drafts, [id]: { ...draft, ...change } })
  }
  return { draft, pick, patch }
}

export function useKeyboardDraft(player: Player) {
  const { draft, pick, patch } = useDrafts(player)
  const { choice, history, remember } = draft
  function change(next: KeyboardChoice) {
    if (next.keys === choice.keys && next.layer === choice.layer) return
    patch({ choice: next, history: [...history, choice] })
  }
  function load({ keys, layer }: LayerChoice) {
    const notes = new Map(choice.keys.map(k => [k.slot, k.pitch]))
    const mapped = keys.map(k => ({ ...k, pitch: notes.get(k.slot)! }))
    change({ ...choice, layer, keys: mapped })
  }
  function apply() {
    player.setKeyboard(choice)
    return rememberBindings(choice, remember)
  }
  return { ...draft, pick, patch, change, load, apply,
    reset: () => change(original(choice.preset)),
    undo: () => patch({ choice: history.at(-1)!, history: history.slice(0, -1) }) }
}
