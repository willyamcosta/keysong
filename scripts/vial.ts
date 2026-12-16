import { readFileSync, writeFileSync } from 'node:fs'
import { geometry } from '../src/music/geometry.ts'
import { readMatrix } from '../src/vial/layout.ts'
import { generateLayout } from '../src/vial/generate.ts'

function layerArgs(args: string[]) {
  const from = /^--from=(\d+)$/.exec(args[0] ?? '')
  const sourceLayer = from ? Number(from[1]) : 0
  return { sourceLayer, overrides: parseOverrides(from ? args.slice(1) : args) }
}

function parseOverrides(args: string[]) {
  const overrides: Record<string, string> = {}
  for (const arg of args) {
    const match = /^(\d+)=(KC_\w+)$/.exec(arg)
    if (!match) throw new Error(`Expected slot=KC_CODE, received "${arg}".`)
    const slot = match[1]!
    if (slot in overrides) throw new Error(`Multiple overrides for slot ${slot}.`)
    overrides[slot] = match[2]!
  }
  return overrides
}

function run(args: string[]) {
  const [source, destination, layer, slot, target, ...changes] = args
  if (!source || !destination || !layer || !slot || !target) {
    throw new Error('Usage: npm run vial -- input.json output.json entryLayer entrySlot musicLayer [--from=N] [slot=KC_CODE ...]')
  }
  const input = readMatrix(readFileSync(source, 'utf8'), geometry)
  const output = generateLayout(input, geometry, {
    ...layerArgs(changes), entryLayer: Number(layer), entrySlot: Number(slot),
    musicLayer: Number(target), exitSlot: geometry.exitSlot
  })
  writeFileSync(destination, JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(`Wrote layer ${target} to ${destination}. Exit at thumb slot ${geometry.exitSlot}.`)
}

try {
  run(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
