// Draws docs/thumbs/<clip>-<body>.webp, the small pictures in the lists. Needs Playwright with Chromium.
// Usage: npm run dev in one terminal, then npm run thumbs
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const { chromium } = createRequire(import.meta.url)('playwright')
const docs = resolve(import.meta.dirname, '../docs')
const ids = JSON.parse(readFileSync(join(docs, 'data/catalog.json'), 'utf8'))
mkdirSync(join(docs, 'thumbs'), { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function draw(sex) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto('http://localhost:8080/data/catalog.json')
  await page.setContent('<canvas id="c" style="width:480px;height:480px"></canvas>')
  for (const { id, frames, muscles } of ids) {
    const url = await page.evaluate(async ({ id, sex, frame, shares }) => {
      const { ExercisePlayer } = await import('/vendor/player.js')
      const canvas = document.getElementById('c')
      window.player ??= new ExercisePlayer(canvas, { data: '/data', accent: 0xe0281c })
      player.pause()
      await player.load(id, sex, shares)
      player.seek(frame)
      // Read the picture in the same frame it is drawn, before the browser clears it.
      const copy = document.createElement('canvas')
      copy.width = copy.height = 480
      const ctx = copy.getContext('2d', { willReadFrequently: true })
      player.wake()
      await new Promise((done) => requestAnimationFrame(() => { ctx.drawImage(canvas, 0, 0, 480, 480); done() }))
      const { data } = ctx.getImageData(0, 0, 480, 480)
      let [l, t, r, b] = [480, 480, 0, 0]
      for (let i = 0; i < 480 * 480; i++) {
        if (data[4 * i + 3] < 120) continue
        const [x, y] = [i % 480, Math.floor(i / 480)]
        l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y)
      }
      const out = document.createElement('canvas')
      const scale = 320 / Math.max(r - l, b - t)
      out.width = Math.round((r - l) * scale)
      out.height = Math.round((b - t) * scale)
      out.getContext('2d').drawImage(copy, l, t, r - l, b - t, 0, 0, out.width, out.height)
      return out.toDataURL('image/webp', 0.86)
    }, { id, sex, frame: Math.round(frames * 0.45), shares: muscles.map((m) => m.share) })
    writeFileSync(join(docs, `thumbs/${id}-${sex}.webp`), Buffer.from(url.split(',')[1], 'base64'))
  }
}
await Promise.all([draw('male'), draw('female')])
await browser.close()
