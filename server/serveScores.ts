import type { ServerResponse } from 'node:http'
import type { Connect } from 'vite'
import practice from '../config/practice.json' with { type: 'json' }
import catalog from '../config/catalog.json' with { type: 'json' }
import { readScores, scoreUrl } from './xivmidi.ts'

async function load(url: URL, signal: AbortSignal) {
  const response = await fetch(url, { signal, redirect: 'error' })
  if (!response.ok || !response.body) throw new Error('XIVMIDI unavailable')
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > practice.maxFileBytes) throw new Error('Response too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function sendScore(url: URL, response: ServerResponse, closed: AbortSignal) {
  const search = url.pathname === '/files'
  const timeout = AbortSignal.timeout(search ? catalog.searchTimeoutMs : catalog.downloadTimeoutMs)
  const data = await load(url, AbortSignal.any([closed, timeout]))
  if (search) {
    const result = readScores(data.toString(), Number(url.searchParams.get('page')))
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result))
    return
  }
  if (data.toString('ascii', 0, 4) !== 'MThd') throw new Error('Expected MIDI')
  response.writeHead(200, { 'Content-Type': 'audio/midi' }).end(data)
}

export const serveScores: Connect.NextHandleFunction = (req, res) => {
  const url = req.method === 'GET' && scoreUrl(req.url ?? '')
  if (!url) {
    res.writeHead(400).end()
    return
  }
  const controller = new AbortController()
  res.on('close', () => controller.abort())
  void sendScore(url, res, controller.signal).catch(() => {
    if (!res.destroyed) res.writeHead(502).end()
  })
}
