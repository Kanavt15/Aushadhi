import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { runnerImport, type Plugin } from 'vite'

/** Gives every plant an address of its own, plants/<id>/, from the one file plants/index.html. */
export function plantPages(): Plugin {
  let out = ''
  return {
    name: 'plant-pages',
    configResolved(config) {
      out = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((request, _, next) => {
        if (/^\/plants\/[a-z-]+\/?(\?.*)?$/.test(request.url ?? '')) request.url = '/plants/index.html'
        next()
      })
    },
    async closeBundle() {
      const { PLANTS } = (await runnerImport<typeof import('./src/plants')>('./src/plants/index.ts')).module
      const page = readFileSync(join(out, 'plants/index.html'), 'utf8')
      for (const { id, name, botanicalName, description } of PLANTS) {
        mkdirSync(join(out, 'plants', id), { recursive: true })
        writeFileSync(
          join(out, 'plants', id, 'index.html'),
          page
            .replace(/<title>.*?<\/title>/, `<title>${name} (${botanicalName}), Aushadhi</title>`)
            .replace(/(name="description" content=")[^"]*/, `$1${description} Its names, known risks, what studies found and every source.`),
        )
      }
    },
  }
}
