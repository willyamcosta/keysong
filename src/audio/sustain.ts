import { Instrument, type SmplrPreset } from 'smplr'
import { audio } from './config'

const settings = audio.piano.sustain

function similarity(channels: Float32Array[], start: number, length: number) {
  const stride = Math.ceil(length / settings.probes)
  let energy = 0
  let dot = 0
  for (const channel of channels) {
    for (let i = start; i < start + length; i += stride) {
      const a = channel[i]!
      const b = channel[i - length]!
      energy += a * a + b * b
      dot += 2 * a * b
    }
  }
  return energy ? dot / energy : 0
}

function bestLength(min: number, max: number, step: number, score: (length: number) => number) {
  let best = min
  let highest = -Infinity
  for (let length = min; length <= max; length += step) {
    const value = score(length)
    if (value <= highest) continue
    highest = value
    best = length
  }
  return best
}

function matchTail(channels: Float32Array[], start: number, rate: number) {
  const { minLength, maxLength, stride } = settings
  const min = Math.round(rate * minLength)
  const max = Math.min(Math.round(rate * maxLength), start, channels[0]!.length - start)
  if (max < min) return
  const score = (length: number) => similarity(channels, start, length)
  const rough = bestLength(min, max, stride, score)
  return bestLength(Math.max(min, rough - stride), Math.min(max, rough + stride), 1, score)
}

export function crossfadeTail(input: Float32Array, output: Float32Array, start: number) {
  output.set(input.subarray(0, start))
  const length = output.length - start
  // End on the original frame just before the loop, keeping both stereo channels in phase.
  for (let i = 0; i < length; i++) {
    const blend = .5 - .5 * Math.cos(Math.PI * i / (length - 1))
    const sample = input[start + i]!
    output[start + i] = sample + blend * (input[start + i - length]! - sample)
  }
}

function extendNote(context: BaseAudioContext, source: AudioBuffer) {
  const { numberOfChannels, sampleRate } = source
  const channels = Array.from({ length: numberOfChannels }, (_, c) => source.getChannelData(c))
  const start = Math.round(sampleRate * settings.start)
  const length = matchTail(channels, start, sampleRate)
  if (!length) return
  const buffer = context.createBuffer(numberOfChannels, start + length, sampleRate)
  channels.forEach((input, c) => crossfadeTail(input, buffer.getChannelData(c), start))
  return { buffer, loopStart: start / sampleRate, loopEnd: buffer.duration }
}

export const HeldPiano = Instrument<{ preset: SmplrPreset }>(async (context, { preset }, engine) => {
  const buffers = await engine.loader.load(preset)
  for (const region of preset.groups.flatMap(g => g.regions)) {
    const source = buffers.get(region.sample)
    if (!source) continue
    const note = extendNote(context, source)
    if (!note) continue
    buffers.set(region.sample, note.buffer)
    region.loop = true
    region.loopStart = note.loopStart
    region.loopEnd = note.loopEnd
  }
  await engine.loadInstrument(preset, { buffers })
})
