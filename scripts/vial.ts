import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { readMatrix } from '../src/vial/layout.ts'
import { generateLayout } from '../src/vial/generate.ts'
import { selectMatrix } from './cliMatrix.ts'

const string = { type: 'string' } as const
const options = { matrix: string, preset: string, layout: string, thumbs: string, from: string, exit: string }
const usage = 'Usage: npm run vial -- input.json output.json entryLayer entrySlot musicLayer ' +
  '(--matrix=path [--layout=name] [--thumbs=slots] | --preset=id) [--exit=slot] [--from=N] [slot=KC_CODE ...]'

function argumentsFor(args: string[]) {
  const { positionals, values, tokens } = parseArgs({ args, options, allowPositionals: true, tokens: true })
  const seen = new Set<string>()
  for (const token of tokens) {
    if (token.kind !== 'option') continue
    if (seen.has(token.name) || !token.value) throw new Error(`Supply one value for --${token.name}.`)
    seen.add(token.name)
  }
  const [source, destination, layer, slot, target, ...changes] = positionals
  if (!source || !destination || !layer || !slot || !target) throw new Error(usage)
  return { source, destination, layer, slot, target, changes, values }
}

function index(value: string, label: string) {
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`Expected a whole number for ${label}.`)
  }
  return Number(value)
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
  const { source, destination, layer, slot, target, changes, values } = argumentsFor(args)
  const matrix = selectMatrix(values)
  const exitSlot = values.exit ? index(values.exit, '--exit') : matrix.thumbs[0]
  if (exitSlot === undefined) throw new Error('No thumb is marked. Choose a physical --exit=slot.')
  const input = readMatrix(readFileSync(source, 'utf8'), matrix)
  const output = generateLayout(input, matrix, {
    sourceLayer: index(values.from ?? '0', '--from'), entryLayer: index(layer, 'entryLayer'),
    entrySlot: index(slot, 'entrySlot'), musicLayer: index(target, 'musicLayer'),
    exitSlot, overrides: parseOverrides(changes)
  })
  writeFileSync(destination, JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(`Wrote layer ${target} to ${destination}. Exit at slot ${exitSlot}.`)
}

try {
  run(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
