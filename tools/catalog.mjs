// Reads every chart and season, checks nothing is duplicated, and writes what the website and the README files need.
//   npm run catalog
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { FAMILIES } from '../lib/families.js'
import { parseCsv } from '../lib/data.js'
import { chartFiles } from './check.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(ROOT, ...p)
const read = (...p) => fs.readFileSync(at(...p), 'utf8')
const write = (text, ...p) => { if (!fs.existsSync(at(...p)) || read(...p) !== text) fs.writeFileSync(at(...p), text) }
const problems = []

// ───────────── charts ─────────────
const charts = []
for (const { id, path: p } of chartFiles()) {
  const { meta } = await import(pathToFileURL(at(p)))
  charts.push({ id, season: +id.slice(0, 4), path: p, title: meta.title, question: meta.question, form: meta.form, family: meta.family, data: [meta.data].flat(), scope: meta.scope })
  if (meta.id !== id) problems.push(`${p}: meta.id is ${meta.id}`)
  if (!FAMILIES.some((f) => f.id === meta.family)) problems.push(`${id}: unknown family ${meta.family}`)
  for (const d of [meta.data].flat()) if (!fs.existsSync(at(path.dirname(p), '..', 'data', d))) problems.push(`${id}: missing data file ${d}`)
}
for (const key of ['id', 'form', 'title']) {
  const seen = new Map()
  for (const c of charts) { const k = c[key].toLowerCase(); if (seen.has(k)) problems.push(`${key} "${c[key]}" is used by ${seen.get(k)} and ${c.id}`); else seen.set(k, c.id) }
}

// ───────────── seasons ─────────────
const nice = (game) => game.replace(/^FIRST\s+/i, '').replace(/^Destination:\s*/i, '').replace(/[℠™®]|\s+presented by.*$/gi, '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())
const seasons = fs.readdirSync(at('seasons')).filter((d) => /^\d{4}$/.test(d) && fs.existsSync(at('seasons', d, 'season.json'))).sort().map((d) => {
  const s = JSON.parse(read('seasons', d, 'season.json'))
  const files = fs.readdirSync(at('seasons', d, 'data')).filter((f) => f.endsWith('.csv')).map((f) => { const rows = parseCsv(read('seasons', d, 'data', f)); return { name: f, rows: rows.length, columns: Object.keys(rows[0] ?? {}).length } })
  return { year: +d, game: s.game, short: s.short ?? nice(s.game), tagline: s.tagline, files }
})
write(JSON.stringify({ charts, seasons }, null, 1) + '\n', 'catalog.json')

// ───────────── a picture index in every season folder, for people browsing on GitHub ─────────────
const picture = (c, up) => `<a href="${up}${c.path}"><picture><source media="(prefers-color-scheme: dark)" srcset="${up}thumbs/${c.id}-dark.webp"><img src="${up}thumbs/${c.id}.webp" width="260" alt="${c.form}"></picture></a>`
export const grid = (list, up, columns = 3) => {
  const rows = []
  for (let i = 0; i < list.length; i += columns) rows.push('<tr>\n' + list.slice(i, i + columns).map((c) => `<td width="280" valign="top">${picture(c, up)}<br><b>${c.title}</b><br>${c.form} · ${c.id}</td>`).join('\n') + '\n</tr>')
  return `<table>\n${rows.join('\n')}\n</table>`
}
for (const s of seasons) {
  const own = charts.filter((c) => c.season === s.year)
  if (!own.length) continue
  const parts = FAMILIES.map((f) => { const g = own.filter((c) => c.family === f.id); return g.length ? `## ${f.name}\n\n${f.ask}\n\n${grid(g, '../../')}\n` : '' }).filter(Boolean)
  write(`# ${s.year} ${s.short}: ${own.length} charts\n\n${s.tagline}\n\nThe rules and the field are in [season.json](season.json). The data files are explained in [DATA.md](DATA.md).\n\n${parts.join('\n')}`, 'seasons', String(s.year), 'README.md')
}

// ───────────── one long list, sorted by the question a chart answers ─────────────
const line = (c) => `| ${c.question.replaceAll('|', '/')} | [${c.form}](../${c.path}) | ${c.season} |`
write(`# Every chart, by question\n\nFind the question you have, then open the chart that answers it. The season only says where the example data comes from: every chart can be moved to a new game by changing \`prepare()\`.\n\n${FAMILIES.map((f) => `- [${f.name}](#${f.name.toLowerCase().replaceAll(' ', '-')}): ${f.ask}`).join('\n')}\n\n${FAMILIES.map((f) => `## ${f.name}\n\n| Question | Chart | Season |\n|---|---|---|\n${charts.filter((c) => c.family === f.id).map(line).join('\n')}\n`).join('\n')}`, 'docs', 'ALL-CHARTS.md')

const count = Object.fromEntries(FAMILIES.map((f) => [f.name, charts.filter((c) => c.family === f.id).length]))
console.log(`${charts.length} charts, ${new Set(charts.map((c) => c.form)).size} different techniques, ${seasons.length} seasons`)
console.log(Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', '))
if (problems.length) { console.log(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`); process.exitCode = 1 }
