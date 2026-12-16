import { readFileSync, writeFileSync } from 'node:fs'
import keyboard from '../config/keyboard.json' with { type: 'json' }
import { generateLayout } from '../src/vial/generate.ts'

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
    throw new Error('Usage: npm run vial -- input.json output.json entryLayer entrySlot musicLayer [slot=KC_CODE ...]')
  }
  const { layout } = keyboard.layouts.LAYOUT_split_3x5_2
  const rows = keyboard.matrix_pins.direct
  const cols = rows[0]!.length
  const slots = layout.map(({ matrix }) => matrix[0]! * cols + matrix[1]!)
  const thumbs = slots.filter(n => Math.floor(n / cols) % rows.length === rows.length - 1)
  const input: unknown = JSON.parse(readFileSync(source, 'utf8'))
  const output = generateLayout(input, { slots, thumbs }, {
    sourceLayer: 0, entryLayer: Number(layer), entrySlot: Number(slot),
    musicLayer: Number(target), exitSlot: thumbs[0]!, overrides: parseOverrides(changes)
  })
  writeFileSync(destination, JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(`Wrote layer ${target} to ${destination}. Exit at thumb slot ${thumbs[0]}.`)
}

try {
  run(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
