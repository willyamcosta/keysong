import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import { serveScores } from './server/serveScores.ts'
import catalog from './config/catalog.json' with { type: 'json' }

function addCatalog(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(catalog.xivRoute, serveScores)
}

export default defineConfig({
  build: { license: { fileName: 'licenses/dependencies.txt' } },
  plugins: [{ name: 'xivmidi', configureServer: addCatalog, configurePreviewServer: addCatalog }]
})
