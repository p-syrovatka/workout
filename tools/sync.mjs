// Copies the 3D files that docs/workouts.json uses, and builds the player.
// Usage: npm run sync -- <path to a clone of cihataykas/talktofit-3d-exercises>
import { build } from 'esbuild'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const source = process.argv[2]
if (!source) throw new Error('Give the path to a talktofit-3d-exercises clone')
const root = resolve(import.meta.dirname, '..')
const docs = join(root, 'docs')
const data = join(docs, 'data')
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))

const ids = new Set()
for (const plan of json(join(docs, 'workouts.json'))) {
  for (const e of [...(plan.warmup ?? []), ...plan.days.flatMap((d) => d.exercises)]) if (e.clip) ids.add(e.clip)
}
const catalog = json(join(source, 'data/catalog.json')).filter((e) => ids.has(e.id))
const missing = [...ids].filter((id) => !catalog.some((e) => e.id === id))
if (missing.length) throw new Error(`Not in the TalktoFit catalog: ${missing.join(', ')}`)

const files = new Set(['skins/male.jpg', 'skins/female.jpg', 'equipment/gym3d-LICENSE.txt'])
const pair = (folder, name) => ['json', 'bin'].forEach((ext) => files.add(`${folder}/${name}.${ext}`))
for (const id of ids) {
  for (const sex of ['male', 'female']) {
    const file = `clips/${id}-${sex}.bin`
    files.add(file)
    const bytes = readFileSync(join(source, 'data', file))
    const header = JSON.parse(bytes.subarray(8, bytes.readUInt32LE(4)).toString())
    pair('rigs', header.rig)
    const gear = [header.prop, header.stationary, ...(header.pieces ?? []).map((p) => p[0]), ...(header.rigid ?? [])]
    gear.filter(Boolean).forEach((name) => pair('equipment', name))
  }
}
rmSync(data, { recursive: true, force: true })
for (const file of files) cpSync(join(source, 'data', file), join(data, file))
writeFileSync(join(data, 'catalog.json'), JSON.stringify(catalog, null, 1))

mkdirSync(join(docs, 'vendor'), { recursive: true })
await build({
  entryPoints: [join(source, 'web/src/player/index.ts')],
  outfile: join(docs, 'vendor/player.js'),
  bundle: true, minify: true, format: 'esm', target: 'es2022',
  nodePaths: [join(root, 'node_modules')],
})
cpSync(join(source, 'LICENSE'), join(docs, 'vendor/talktofit-LICENSE.txt'))
cpSync(join(root, 'node_modules/three/LICENSE'), join(docs, 'vendor/three-LICENSE.txt'))
console.log(`${ids.size} exercises, ${files.size} data files`)
