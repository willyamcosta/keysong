import { pianoToPreset, Sampler, Soundfont, type Smplr, type SmplrPreset } from 'smplr'
import { audio } from './config'
import { HeldPiano } from './sustain'
import programs from './gm.json'

export type Instrument = 'piano' | 'drums' | number
export type SoundBank = Instrument | 'click' | 'held'

export function programName(program: number): string {
  const slug = programs[program]
  if (!slug) return 'Unknown instrument'
  return slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('__', ' + ').replaceAll('_', ' ')
}

export const choices: { value: Instrument, label: string }[] = [
  { value: 'piano', label: 'Grand piano' },
  ...audio.soundfont.programs.map(value => ({ value, label: programName(value) })),
]

export function grandPreset(velocityRange: [number, number] = [1, 127]): SmplrPreset {
  const { baseUrl, roots, release, velocityResponse } = audio.piano
  const preset = pianoToPreset({
    baseUrl, formats: ['ogg'], decayTime: release, detune: 0,
    notesToLoad: { notes: roots, velocityRange },
  })
  preset.defaults = { ...preset.defaults, ampVelTrack: velocityResponse }
  return preset
}

export function drumPreset(): SmplrPreset {
  const { baseUrl, samples, firstKey } = audio.drums
  return {
    samples: { baseUrl, formats: ['ogg'] },
    groups: [{ regions: samples.map((sample, index) => ({ sample, key: firstKey + index })) }],
  }
}

async function fetchSample(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(audio.timeoutMs) })
  if (!response.ok) throw new Error(`Sample unavailable (${response.status})`)
  return response
}

export function openInstrument(context: AudioContext, destination: AudioNode, key: SoundBank, piano?: Smplr): Smplr {
  const options = { destination, maxVoices: audio.maxVoices, storage: { fetch: fetchSample } }
  if (key === 'piano') return Sampler(context, { ...options, preset: grandPreset() })
  if (key === 'held') {
    if (!piano) throw new Error('Grand piano unavailable')
    const velocity = Math.round(audio.keyVelocity * 127)
    return HeldPiano(context, { ...options, loader: piano.loader, preset: grandPreset([velocity, velocity]) })
  }
  if (key === 'click') {
    const notesToLoad = { notes: [audio.countIn.note] }
    return Sampler(context, { ...options, preset: drumPreset(), notesToLoad })
  }
  if (key === 'drums') return Sampler(context, { ...options, preset: drumPreset() })
  const instrument = programs[key]
  if (!instrument) throw new Error('Unknown MIDI program')
  return Soundfont(context, {
    ...options, instrument, kit: audio.soundfont.kit,
    notesToLoad: { notes: audio.soundfont.roots, fallback: 'nearest' },
  })
}
