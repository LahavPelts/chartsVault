// Loads a chart module with its data and draws it. This is all a page needs:
//   import { show } from './lib/chart.js'
//   show(document.querySelector('#here'), 'seasons/2023/charts/07-some-chart.js')
import { parseCsv } from './data.js'

const ROOT = new URL('../', import.meta.url)
const cache = new Map()
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make().catch((e) => { cache.delete(key); throw e })); return cache.get(key) }
const text = async (path) => { const r = await fetch(new URL(path, ROOT)); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.text() }

/** Fetches the chart's CSV files and the season's rules. Files are cached, so pages with many charts stay quick. */
export async function load(path) {
  const chart = await import(new URL(path, ROOT)), dir = path.split('/charts/')[0]
  const names = [chart.meta.data].flat()
  const [season, ...tables] = await Promise.all([once(dir, async () => JSON.parse(await text(`${dir}/season.json`))), ...names.map((n) => once(`${dir}/${n}`, async () => parseCsv(await text(`${dir}/data/${n}`))))])
  const files = Object.fromEntries(names.map((n, i) => [n.replace(/\.csv$/, ''), tables[i]]))
  return { chart, season, files, rows: chart.prepare(files, season) }
}
/** Draws a chart into an element and redraws it when the element changes width. Returns what load() returned. */
export async function show(el, path) {
  const c = await load(path)
  let width = 0
  const draw = () => { const w = Math.round(el.clientWidth); if (w && w !== width) { width = w; c.chart.draw(el, c.rows, { season: c.season }) } }
  draw()
  new ResizeObserver(draw).observe(el)
  return c
}
