// Takes the small light and dark pictures of every chart for the gallery.
//   npm run thumbs              only charts that changed since their picture was taken
//   npm run thumbs -- 2023      one season      (--all takes every picture again)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chartFiles, openBrowser } from './check.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2)
const age = (p) => (fs.existsSync(path.join(ROOT, p)) ? fs.statSync(path.join(ROOT, p)).mtimeMs : 0)
const newest = Math.max(age('lib/vault.js'), age('lib/vault.css'), age('lib/field.js'))
const jobs = chartFiles(args.filter((a) => !a.startsWith('--'))).flatMap((c) => ['light', 'dark'].map((theme) => ({ ...c, theme, file: `thumbs/${c.id}${theme === 'dark' ? '-dark' : ''}.webp` })))
  .filter((j) => args.includes('--all') || age(j.file) < Math.max(newest, age(j.path)))
fs.mkdirSync(path.join(ROOT, 'thumbs'), { recursive: true })
if (!jobs.length) { console.log('All pictures are up to date.'); process.exit(0) }

const { browser, site, close } = await openBrowser(), total = jobs.length, failed = []
async function worker() {
  const page = await browser.newPage()
  while (jobs.length) {
    const j = jobs.shift(), size = async (width) => { await page.setViewport({ width, height: 800, deviceScaleFactor: 1 }); await new Promise((r) => setTimeout(r, 90)); return page.evaluate(() => Math.ceil(document.querySelector('#chart').getBoundingClientRect().height)) }
    try {
      await page.setViewport({ width: 600, height: 800, deviceScaleFactor: 1 })
      await page.goto(`${site}/embed.html?chart=${j.path}&theme=${j.theme}`, { waitUntil: 'load', timeout: 20000 })
      await page.waitForFunction('window.vault', { timeout: 20000 })
      if (await page.evaluate(() => window.vault.error)) throw new Error('the chart does not draw')
      // tall charts are drawn wider, so every picture ends up close to the 8:5 tile without cutting anything off
      const width = Math.round(Math.max(560, Math.min(860, 1.6 * await size(600)))), height = await size(width)
      await page.setViewport({ width, height, deviceScaleFactor: 480 / width })
      await new Promise((r) => setTimeout(r, 180)) // let the last drawing finish
      await page.screenshot({ path: path.join(ROOT, j.file), type: 'webp', quality: 82 })
    } catch (e) { if (!j.again) { jobs.push({ ...j, again: true }); continue } failed.push(`${j.id} ${j.theme}: ${e.message.split('\n')[0]}`) }
  }
  await page.close()
}
await Promise.all(Array.from({ length: Math.min(4, total) }, worker))
await close()
console.log(`${total - failed.length} pictures taken${failed.length ? `, ${failed.length} failed:\n- ${failed.join('\n- ')}` : ''}`)
process.exit(failed.length ? 1 : 0)
