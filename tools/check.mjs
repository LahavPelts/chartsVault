// Draws charts in a real browser, saves a picture of each and reports layout and data problems.
//   node tools/check.mjs                     every chart
//   node tools/check.mjs 2023                one season
//   node tools/check.mjs 2023-07 2023-08     some charts
//   options: --dark  --width 720  --out .shots  --quiet (only charts with problems)
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { serve } from './serve.mjs'
import { FAMILIES } from '../lib/families.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p))

/** All chart files, as { id: '2023-07', path: 'seasons/2023/charts/07-name.js' } */
export function chartFiles(wanted = []) {
  const out = []
  for (const y of fs.readdirSync(path.join(ROOT, 'seasons')).filter((d) => /^\d{4}$/.test(d)).sort()) {
    const dir = path.join(ROOT, 'seasons', y, 'charts')
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((f) => /^\d\d-[\w-]+\.js$/.test(f)).sort()) out.push({ id: `${y}-${f.slice(0, 2)}`, path: `seasons/${y}/charts/${f}` })
  }
  return wanted.length ? out.filter((c) => wanted.some((w) => c.id === w || c.id.startsWith(w + '-') || c.path === w)) : out
}

/** Uses the browser and server from CHECK_BROWSER / CHECK_SITE when they are set, otherwise starts its own. */
export async function openBrowser() {
  if (process.env.CHECK_BROWSER) {
    const browser = await puppeteer.connect({ browserURL: process.env.CHECK_BROWSER, defaultViewport: null })
    return { browser, site: process.env.CHECK_SITE, close: () => browser.disconnect() }
  }
  const server = await serve(0), browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
  return { browser, site: `http://127.0.0.1:${server.address().port}`, close: async () => { await browser.close(); server.close() } }
}

/** Limits how many pages are open at once across all running checks. */
async function slot(max = +(process.env.CHECK_SLOTS ?? 4)) {
  const dir = path.join(os.tmpdir(), 'vault-slots'); fs.mkdirSync(dir, { recursive: true })
  for (;;) {
    for (let i = 0; i < max; i++) {
      const f = path.join(dir, String(i))
      try { if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs > 60000) fs.rmSync(f, { force: true }); fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); return () => fs.rmSync(f, { force: true }) } catch { /* taken */ }
    }
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 200))
  }
}

// runs inside the page
function inspect(narrow) {
  const box = document.querySelector('#chart > div'), out = [], v = window.vault
  if (v.error) return ['ERROR ' + v.error]
  const all = [...box.querySelectorAll('*')], marks = box.querySelectorAll('svg path, svg rect, svg circle, svg line, svg polygon, svg ellipse, td, .mark').length
  if (marks < 3) out.push(`almost nothing was drawn (${marks} marks)`)
  for (const e of all) for (const a of e.attributes) if (/NaN|undefined|Infinity/.test(a.value)) { out.push(`bad number in <${e.tagName} ${a.name}="${a.value.slice(0, 60)}">`); if (out.length > 6) return out }
  const area = box.getBoundingClientRect(), texts = [...box.querySelectorAll('svg text, td, th, .vc-legend em')].filter((t) => t.textContent.trim() && t.getBoundingClientRect().width > 0 && getComputedStyle(t).visibility !== 'hidden' && !t.closest('defs'))
  for (const t of texts) if (/\bNaN\b|undefined|\bnull\b|Infinity|\[object/.test(t.textContent)) { out.push(`text shows "${t.textContent.slice(0, 50)}"`); break }
  if (box.scrollWidth > box.clientWidth + 1) out.push(`wider than its container by ${box.scrollWidth - box.clientWidth}px`)
  const label = (t) => `"${t.textContent.trim().slice(0, 34)}"`
  const cut = texts.filter((t) => { const s = t.closest('svg'); if (!s) return false; const r = t.getBoundingClientRect(), c = s.getBoundingClientRect(); return r.left < c.left - 1.5 || r.right > c.right + 1.5 || r.top < c.top - 2.5 || r.bottom > c.bottom + 2.5 })
  if (cut.length) out.push(`${cut.length} label(s) cut off at the edge: ${cut.slice(0, 5).map(label).join(', ')}`)
  const svgT = texts.filter((t) => t.closest('svg') && !/rotate\((?!0)/.test((t.getAttribute('transform') ?? '') + (t.parentNode.getAttribute?.('transform') ?? ''))).slice(0, 900), R = svgT.map((t) => t.getBoundingClientRect()), hits = []
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    if (w > 1.5 && h > 3 && w * h > 0.12 * Math.min(a.width * a.height, b.width * b.height)) hits.push(`${label(svgT[i])} x ${label(svgT[j])}`)
  }
  if (hits.length) out.push(`${hits.length} overlapping label pair(s): ${hits.slice(0, 5).join('; ')}`)
  const small = texts.filter((t) => parseFloat(getComputedStyle(t).fontSize) < 9.5); if (small.length) out.push(`${small.length} label(s) smaller than 9.5px: ${small.slice(0, 3).map(label).join(', ')}`)
  if (narrow) return out
  const bad = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\b(steelblue|tomato|orange|green|purple|gold|crimson|black|white|gr[ae]y)\b/i
  const raw = all.filter((e) => bad.test(e.getAttribute('fill') ?? '') || bad.test(e.getAttribute('stroke') ?? '') || bad.test(e.getAttribute('style') ?? '')); if (raw.length) out.push(`${raw.length} hard-coded colour(s), use C / cat / seq instead, e.g. ${(raw[0].getAttribute('fill') ?? raw[0].getAttribute('stroke') ?? raw[0].getAttribute('style')).slice(0, 40)}`)
  const wears = texts.filter((t) => /--(s\d|q\d|o\d|d\d|red|blue)\b/.test(t.getAttribute('fill') ?? '') || /(^|;)\s*(fill|color):\s*var\(--(s\d|q\d|o\d|d\d|red|blue)\)/.test(t.getAttribute('style') ?? '')); if (wears.length) out.push(`${wears.length} label(s) wear a data colour (text uses ink; put a coloured mark beside it): ${label(wears[0])}`)
  if (!box.querySelector('.hit, .nearest, .crosshair')) out.push('no tooltip on anything (use tip, nearest or crosshair)')
  if (!Array.isArray(v.rows) || !v.rows.length) out.push('prepare() did not return a non-empty list of rows')
  const t = v.takeaway; if (typeof t !== 'string' || !t.trim()) out.push('takeaway() returned no text'); else { if (/NaN|undefined|null|Infinity/.test(t)) out.push(`takeaway shows a bad value: ${t}`); if (t.length > 260) out.push(`takeaway is long (${t.length} characters)`) }
  const m = v.chart.meta; for (const k of ['id', 'title', 'question', 'form', 'family', 'data', 'scope', 'shape', 'read', 'adapt']) if (!m[k] || !String(m[k]).trim()) out.push(`meta.${k} is missing`)
  return out
}

/** Draws one chart and returns { id, problems, file, rows, title, takeaway, ms } */
export async function checkChart(browser, site, { id, path: p }, { theme = 'light', width = 720, out = '.shots', scale = 1, narrow = true, shot = true } = {}) {
  const free = await slot(), page = await browser.newPage(), problems = []
  try {
    page.on('pageerror', (e) => problems.push('page error: ' + e.message.slice(0, 200)))
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location()?.url ?? '')) problems.push('console: ' + m.text().slice(0, 200)) })
    await page.setViewport({ width: width + 28, height: 700, deviceScaleFactor: scale })
    const t0 = Date.now()
    await page.goto(`${site}/embed.html?chart=${p}&theme=${theme}`, { waitUntil: 'load', timeout: 20000 })
    await page.waitForFunction('window.vault', { timeout: 20000 })
    await new Promise((r) => setTimeout(r, 60))
    problems.push(...await page.evaluate(inspect, false))
    const info = await page.evaluate(() => { const v = window.vault; return v.error ? {} : { title: v.chart.meta.title, form: v.chart.meta.form, family: v.chart.meta.family, metaId: v.chart.meta.id, rows: v.rows?.length, takeaway: v.takeaway, height: Math.ceil(document.querySelector('#chart').getBoundingClientRect().height) } })
    if (info.family && !FAMILIES.some((f) => f.id === info.family)) problems.push(`meta.family "${info.family}" is not in lib/families.js`)
    if (info.metaId && info.metaId !== id) problems.push(`meta.id is ${info.metaId}, the file name says ${id}`)
    let file
    if (shot && info.height) { file = path.resolve(ROOT, out, `${id}${theme === 'dark' ? '-dark' : ''}.png`); fs.mkdirSync(path.dirname(file), { recursive: true }); await page.setViewport({ width: width + 28, height: Math.min(2400, info.height), deviceScaleFactor: scale }); await new Promise((r) => setTimeout(r, 120)); await page.screenshot({ path: file }) }
    if (info.height > 900) problems.push(`very tall (${info.height}px); aim for 300-640`)
    const ms = Date.now() - t0
    if (narrow && !problems.some((x) => x.startsWith('ERROR'))) { await page.setViewport({ width: 388, height: 700, deviceScaleFactor: 1 }); await new Promise((r) => setTimeout(r, 160)); let small = await page.evaluate(inspect, true); if (small.length) { await new Promise((r) => setTimeout(r, 900)); small = await page.evaluate(inspect, true) } problems.push(...small.map((x) => 'on a phone (360px): ' + x)) }
    return { id, problems, file, ms, ...info }
  } catch (e) { return { id, problems: [...problems, 'ERROR ' + e.message.split('\n')[0]] } } finally { await page.close().catch(() => {}); free() }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = (n) => args.includes('--' + n), value = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d)
  const wanted = args.filter((a, i) => !a.startsWith('--') && !['--width', '--out'].includes(args[i - 1])), list = chartFiles(wanted)
  if (!list.length) { console.log('No charts match ' + wanted.join(' ')); process.exit(1) }
  const { browser, site, close } = await openBrowser(), queue = [...list], results = []
  await Promise.all(Array.from({ length: Math.min(4, list.length) }, async () => { while (queue.length) { const c = queue.shift(), run = () => checkChart(browser, site, c, { theme: flag('dark') ? 'dark' : 'light', width: +value('width', 720), out: value('out', '.shots') }); let r = await run(); if (r.problems.some((x) => /exceeded/.test(x))) r = await run(); results.push(r) } }))
  await close()
  results.sort((a, b) => a.id.localeCompare(b.id))
  for (const r of results) {
    if (flag('quiet') && !r.problems.length) continue
    console.log(`${r.problems.length ? 'FIX ' : 'ok  '} ${r.id}  ${r.title ?? ''}  [${r.rows ?? 0} rows, ${r.ms ?? '?'} ms]${r.file ? '  ' + path.relative(process.cwd(), r.file).replaceAll('\\', '/') : ''}`)
    if (r.takeaway && !flag('quiet')) console.log(`       takeaway: ${r.takeaway}`)
    for (const p of r.problems) console.log(`       - ${p}`)
  }
  const n = results.filter((r) => r.problems.length).length
  console.log(`${results.length} checked, ${results.length - n} clean, ${n} to fix`)
  process.exit(n ? 1 : 0)
}
