// Draws public/thumbs/<body>/<model>.webp for every model that has none yet.
// Run it after an update of talktofit-3d-exercises. It needs Playwright, which is not a dependency:
//   npm install --no-save playwright && npx playwright install chromium && npm run thumbs
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const catalog = JSON.parse(readFileSync(require.resolve('talktofit-3d-exercises/data/catalog.json'), 'utf8'))
const file = (body, id) => `public/thumbs/${body}/${id}.webp`
const jobs = ['male', 'female'].flatMap((body) => {
  mkdirSync(`public/thumbs/${body}`, { recursive: true })
  return catalog.filter(({ id }) => !existsSync(file(body, id))).map((model) => ({ body, model }))
})
console.log(`${jobs.length} pictures to draw`)

const server = await createServer({ server: { port: 5199 } })
await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
async function work() {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto('http://localhost:5199/scripts/thumbs.html')
  await page.waitForFunction(() => 'draw' in window)
  for (let job; (job = jobs.shift()); ) {
    const { id, frames, muscles } = job.model
    const url = await page.evaluate((x) => window.draw(x), { id, body: job.body, frame: Math.round(frames * 0.45), shares: muscles.map((m) => m.share) })
    writeFileSync(file(job.body, id), Buffer.from(url.split(',')[1], 'base64'))
  }
}
try {
  await Promise.all([work(), work(), work()])
} finally {
  await browser.close()
  await server.close()
}
