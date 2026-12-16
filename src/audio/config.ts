export const audio = {
  keyVelocity: 0.74,
  minimumTap: 0.035,
  volumeRamp: 0.012,
  maxVoices: 48,
  timeoutMs: 15000,
  countIn: { ticks: 3, note: 37, velocity: 55 },
  compressor: { threshold: -9, knee: 8, ratio: 8, attack: 0.003, release: 0.18 },
  piano: {
    baseUrl: import.meta.env.BASE_URL + 'audio/grand',
    roots: [29, 35, 40, 45, 48, 52, 55, 59, 62, 65, 69, 72, 76, 79, 83, 89, 93, 100],
    release: 0.32,
    sustain: { enabled: true, start: 0.46, minLength: 0.135, maxLength: 0.255, probes: 90, stride: 6 },
    velocityResponse: 0.62,
  },
  soundfont: {
    kit: 'FluidR3_GM',
    programs: [4, 6, 11, 12, 24, 42, 46, 48, 73],
    roots: [24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100],
  },
  drums: {
    baseUrl: import.meta.env.BASE_URL + 'audio/drums',
    firstKey: 35,
    samples: [
      'kick-alt', 'kick', 'stick-m', 'snare-m', 'clap', 'snare-h', 'tom-ll',
      'hhclosed-short', 'tom-l', 'hhclosed', 'tom-m', 'hhopen', 'tom-m', 'tom-h',
      'crash', 'tom-hh', 'ride', 'crash', 'cowbell', 'tambourine', 'crash',
      'cowbell', 'crash', 'stick-l', 'ride', 'conga-hh', 'conga-l', 'conga-h',
      'conga-m', 'conga-ll', 'snare-l', 'conga-lll', 'stick-h', 'stick-l',
      'cabasa', 'cabasa', 'hhclosed-short', 'hhopen', 'cabasa', 'hhclosed-long',
      'stick-h', 'stick-m', 'stick-l', 'conga-h', 'conga-l', 'hhclosed', 'ride',
    ],
  },
}
