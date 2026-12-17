import { presetFor } from '../src/music/presets'

const split = presetFor('ferris')
export const defaults = split.keys
export const slots = split.matrix!.slots
