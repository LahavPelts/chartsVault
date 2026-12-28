// What the three parts of the Strategy page share: files, choices kept in the address, small bits of HTML.
import { parseCsv } from '../../lib/data.js'
import { escape } from '../common.js'
import { season as settings } from '../../strategy/index.js'
import * as M from '../../strategy/measures.js'

const files = new Map()
/** One CSV file of a season as rows. Each file is fetched once. */
export function table(year, file) {
  const path = `seasons/${year}/data/${file}`
  if (!files.has(path)) files.set(path, fetch(path).then((r) => { if (!r.ok) throw new Error(`${path} is missing`); return r.text() }).then(parseCsv).catch((e) => { files.delete(path); throw e }))
  return files.get(path)
}
const seasons = new Map()
/** Everything the page needs about one season. */
export function open(year) {
  if (!seasons.has(year)) seasons.set(year, (async () => {
    const s = await settings(year), [matches, teams, events, ...sheets] = await Promise.all(['matches.csv', 'teams.csv', 'events.csv', ...s.scouting.map((q) => q.file)].map((f) => table(year, f)))
    const lineup = M.lineups(matches), all = s.scouting.flatMap((q, i) => M.readSheets(q, sheets[i])), rate = M.rated(teams), known = new Map(events.map((e) => [e.event, e]))
    const order = [...new Set([...teams.map((t) => t.event), ...all.map((r) => r.event)])].map((id) => ({ id, name: known.get(id)?.name ?? id, week: known.get(id)?.week ?? 99, sources: s.scouting.filter((q) => all.some((r) => r.source === q.id && r.event === id)), teams: rate.filter((t) => t.event === id) }))
      .sort((a, b) => (b.sources.length > 0) - (a.sources.length > 0) || a.week - b.week || a.name.localeCompare(b.name))
    return { year, s, matches, teams, rate, rating: M.ratingName(teams), lineup, eventName: (id) => known.get(id)?.name ?? id, sheets: all, events: order, unit: s.unit ?? 'points' }
  })().catch((e) => { seasons.delete(year); throw e }))
  return seasons.get(year)
}
export const matchesOf = (d, event) => d.matches.filter((m) => m.event === event)
export const sheetsOf = (d, event, source) => d.sheets.filter((r) => r.event === event && (!source || r.source === source))

export const state = Object.fromEntries(new URLSearchParams(location.search))
/** Changes a choice and writes it into the address, so a page can be shared. page: true makes it a step for the Back button. */
export function set(changes, { page = false } = {}) {
  for (const [k, v] of Object.entries(changes)) if (v === null || v === undefined || v === '') delete state[k]; else state[k] = String(v)
  history[page ? 'pushState' : 'replaceState'](null, '', `?${new URLSearchParams(state)}`)
}
/** Reads the choices from the address again, after Back or Forward. */
export function reread() { for (const k of Object.keys(state)) delete state[k]; Object.assign(state, Object.fromEntries(new URLSearchParams(location.search))) }

export const f1 = (v) => (M.known(v) ? (Number.isInteger(v) ? v.toLocaleString('en') : v.toFixed(1)).replace(/^-(?!0\.0$)/, '−').replace('-0.0', '0.0') : '–')
export const signed = (v) => { if (!M.known(v)) return '–'; const t = Math.abs(v).toFixed(1); return (t === '0.0' ? '' : v > 0 ? '+' : '−') + t }
export const pct = (v) => (M.known(v) ? `${Math.round(100 * v)}%` : '–')
export const words = (v) => { const t = String(v).replaceAll('_', ' ').replaceAll('|', ', '); return t[0].toUpperCase() + t.slice(1) }
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`
/** A fact about a robot as text. */
export const fact = (d, v) => (v === undefined ? '' : d.type === 'yes' ? (v ? 'Yes' : 'No') : d.type === 'number' ? `${f1(v)}${d.unit ? ` ${d.unit}` : ''}` : words(v))

export const select = (id, label, options, value) => `<label class="choice"><span>${label}</span><select class="search" id="${id}">${options.map((o) => (o.group ? `<optgroup label="${escape(o.group)}">${o.options.map((q) => option(q, value)).join('')}</optgroup>` : option(o, value))).join('')}</select></label>`
const option = (o, value) => `<option value="${escape(o.value)}"${String(o.value) === String(value) ? ' selected' : ''}>${escape(o.label)}</option>`
export const eventOptions = (d, scouted) => [{ group: 'Scouted', options: d.events.filter((e) => e.sources.length).map((e) => ({ value: e.id, label: e.name })) }, ...(scouted ? [] : [{ group: 'Official results only', options: d.events.filter((e) => !e.sources.length).map((e) => ({ value: e.id, label: e.name })) }])].filter((g) => g.options.length)
/** The strip of facts under a heading, like the one under every chart. */
export const strip = (cells) => `<dl class="facts">${cells.filter(Boolean).map(([k, v, more]) => `<div><dt>${k}</dt><dd>${v}</dd>${more ? `<dd class="more">${more}</dd>` : ''}</div>`).join('')}</dl>`
export const rows = (head, body, cls = '') => `<div class="scroll ${cls}" tabindex="0"><table><thead><tr>${head.map((h) => `<th${h.n ? ' class="n"' : ''} scope="col">${h.label ?? h}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, i) => `<td${head[i].n ? ' class="n"' : ''}>${c ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
/** What the numbers of this season leave out. It can be long, so only its title shows at first. */
export const notes = (d) => (d.s.notes?.length ? `<details><summary>What these numbers leave out in ${d.year}</summary><ul class="strategy">${d.s.notes.map((n) => `<li>${escape(n)}</li>`).join('')}</ul></details>` : '')

/** The one row of choices under the questions. The season always comes first. */
export function choices(d, html) { const el = document.getElementById('choices'), used = el.contains(document.activeElement) ? document.activeElement.id : null; el.innerHTML = select('year', 'Season', [...d.years].reverse().map((y) => ({ value: y, label: y })), d.year) + html; if (used) el.querySelector(`#${used}`)?.focus({ preventScroll: true }); return el }
/** A few buttons that show one part at a time. */
export const parts = (items, current) => `<div class="parts-nav" role="group" aria-label="Show">${items.map(([k, label]) => `<button type="button" data-part="${k}" aria-pressed="${k === current}">${label}</button>`).join('')}</div>`
export const GRADES = [[0.85, 'Excellent'], [0.65, 'Good'], [0.35, 'Average'], [0.15, 'Below average'], [-1, 'Weak']]
export const grade = (share) => GRADES.find(([from]) => share >= from)[1]
/** Name, word and bar. share is 0 to 1. */
export const meter = (name, share, word, more) => `<div class="meter"><span>${name}</span><b>${word}</b><i style="--v:${Math.round(100 * Math.max(0.02, Math.min(1, share)))}%"></i>${more ? `<small>${more}</small>` : ''}</div>`

const drawn = new Set()
/** Draws a chart now and again whenever its box changes width. */
export function chart(el, draw) {
  let width = 0
  const run = () => { const w = Math.round(el.clientWidth); if (w && w !== width) { width = w; draw(el) } }
  const see = new ResizeObserver(run); see.observe(el); drawn.add(see); run()
}
export const forget = () => { for (const s of drawn) s.disconnect(); drawn.clear() }
export { escape, M }
