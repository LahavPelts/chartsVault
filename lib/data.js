// Reshaping tables of rows. A "table" is always a plain array of objects: [{ team: 254, auto: 12 }, ...].
// Every function returns something new and leaves its input alone, so steps can be chained safely.
// `key` arguments accept a column name ('team') or a function (r => r.team).

const get = (key) => (typeof key === 'function' ? key : (r) => r[key])
const isBlank = (v) => v === null || v === undefined || v === '' || Number.isNaN(v)

// ───────────── reading and writing ─────────────
/** CSV text -> rows. Numbers become numbers, empty cells become null, everything else stays text. */
export function parseCsv(text) {
  const rows = []
  let row = [], cell = '', quoted = false, wasQuoted = false
  const endCell = () => { row.push(wasQuoted ? cell : typed(cell)); cell = ''; wasQuoted = false }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false
    } else if (ch === '"') { quoted = true; wasQuoted = true }
    else if (ch === ',') endCell()
    else if (ch === '\n') { endCell(); rows.push(row); row = [] }
    else if (ch !== '\r') cell += ch
  }
  if (cell !== '' || row.length) { endCell(); rows.push(row) }
  const head = (rows.shift() ?? []).map((h) => String(h ?? '').replace(/^\uFEFF/, '').trim())
  return rows.filter((r) => r.length > 1 || r[0] !== null).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? null])))
}
function typed(s) {
  const t = s.trim()
  if (t === '') return null
  return /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t) ? +t : t
}
/** Rows -> CSV text, quoting only where needed. */
export function toCsv(rows, columns = Object.keys(rows[0] ?? {})) {
  const q = (v) => (isBlank(v) ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v))
  return [columns.join(','), ...rows.map((r) => columns.map((c) => q(r[c])).join(','))].join('\n') + '\n'
}

// ───────────── picking, sorting, cleaning ─────────────
export const sortBy = (rows, key, order = 'asc') => {
  const g = get(key), s = order === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => { const x = g(a), y = g(b); return isBlank(x) ? 1 : isBlank(y) ? -1 : x < y ? -s : x > y ? s : 0 })
}
export const top = (rows, n, key) => sortBy(rows, key, 'desc').slice(0, n)
/** Keeps one row per key. keep: 'first' or 'last' (last = the newest re-submission wins). */
export function uniqueBy(rows, key, keep = 'first') {
  const g = get(key), seen = new Map()
  for (const r of rows) { const k = g(r); if (keep === 'last' || !seen.has(k)) seen.set(k, r) }
  return [...seen.values()]
}
export const dropMissing = (rows, columns) => rows.filter((r) => columns.every((c) => !isBlank(r[c])))
export const fillMissing = (rows, values) => rows.map((r) => ({ ...r, ...Object.fromEntries(Object.entries(values).filter(([c]) => isBlank(r[c])).map(([c, v]) => [c, typeof v === 'function' ? v(r) : v])) }))
/** Adds or replaces columns: derive(rows, { total: r => r.auto + r.teleop }) */
export const derive = (rows, columns) => rows.map((r, i) => { const out = { ...r }; for (const [c, f] of Object.entries(columns)) out[c] = f(out, i, rows); return out })
export const pick = (rows, columns) => rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c]])))

// ───────────── grouping ─────────────
/** Map of key -> rows. */
export function groupBy(rows, key) {
  const g = get(key), m = new Map()
  for (const r of rows) { const k = g(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r) }
  return m
}
/** One output row per group: summarise(rows, 'team', { n: g => g.length, avg: g => mean(g.map(r => r.auto)) }) */
export function summarise(rows, by, columns) {
  const keys = [by].flat()
  const g = groupBy(rows, (r) => JSON.stringify(keys.map((k) => get(k)(r))))
  return [...g.values()].map((group) => ({
    ...Object.fromEntries(keys.map((k, i) => [typeof k === 'function' ? k.name || `key${i}` : k, get(k)(group[0])])),
    ...Object.fromEntries(Object.entries(columns).map(([c, f]) => [c, f(group)])),
  }))
}
export const countBy = (rows, key) => { const out = {}; for (const r of rows) { const k = get(key)(r); out[k] = (out[k] ?? 0) + 1 } return out }

// ───────────── joining and reshaping ─────────────
/** Adds the matching columns of `right` to each row of `left`. how: 'left' keeps every left row, 'inner' only matches. */
export function join(left, right, key, how = 'left') {
  const keys = [key].flat(), id = (r) => JSON.stringify(keys.map((k) => r[k]))
  const index = groupBy(right, id)
  return left.flatMap((l) => { const m = index.get(id(l)); return m ? m.map((r) => ({ ...r, ...l })) : how === 'left' ? [{ ...l }] : [] })
}
/** Wide -> long: one row per (id, column) pair. */
export const pivotLonger = (rows, columns, { names = 'name', values = 'value' } = {}) => rows.flatMap((r) => {
  const rest = Object.fromEntries(Object.entries(r).filter(([c]) => !columns.includes(c)))
  return columns.map((c) => ({ ...rest, [names]: c, [values]: r[c] }))
})
/** Long -> wide: the values found in `names` become columns. */
export function pivotWider(rows, { id, names, values, fill = null, combine = (a) => a[a.length - 1] }) {
  const ids = [id].flat(), cols = [...new Set(rows.map((r) => r[names]))]
  return [...groupBy(rows, (r) => JSON.stringify(ids.map((k) => r[k]))).values()].map((g) => {
    const out = Object.fromEntries(ids.map((k) => [k, g[0][k]])), by = groupBy(g, names)
    for (const c of cols) out[c] = by.has(c) ? combine(by.get(c).map((r) => r[values])) : fill
    return out
  })
}
/** Alliance rows (team1, team2, team3) -> one row per robot per match. */
export const robotRows = (matches) => matches.flatMap((m) => [m.team1, m.team2, m.team3].map((team, i) => ({ ...m, team, station: i + 1 })).filter((r) => !isBlank(r.team)))

// ───────────── order-aware columns ─────────────
/** Adds a column computed inside each group in row order. fn(values, i) sees that group's values of `column`. */
export function withinGroup(rows, by, column, name, fn) {
  const out = rows.map((r) => ({ ...r }))
  for (const g of groupBy(out, by).values()) { const v = g.map((r) => r[column]); g.forEach((r, i) => { r[name] = fn(v, i) }) }
  return out
}
export const rollingMean = (size) => (v, i) => { const w = v.slice(Math.max(0, i - size + 1), i + 1).filter((x) => !isBlank(x)); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null }
export const runningTotal = (v, i) => v.slice(0, i + 1).reduce((a, b) => a + (b ?? 0), 0)
export const previous = (v, i) => (i ? v[i - 1] : null)
/** 1 = best. Ties share the better rank, like event rankings do. */
export function rank(rows, key, { name = 'rank', order = 'desc' } = {}) {
  const s = sortBy(rows, key, order), g = get(key)
  let last, r = 0
  return s.map((row, i) => { if (!i || g(row) !== last) r = i + 1; last = g(row); return { ...row, [name]: r } })
}
/** Cuts a number into labelled bins: bin([0, 10, 20])(14) -> '10-20' */
export const bin = (edges) => (v) => { for (let i = 0; i < edges.length - 1; i++) if (v >= edges[i] && (v < edges[i + 1] || (i === edges.length - 2 && v <= edges[i + 1]))) return `${edges[i]}-${edges[i + 1]}`; return null }
/** Sorts match names the way an event runs: qm1, qm2, ... sf1m1, ... f1m1 */
export const matchOrder = (match) => { const [, level, a, b] = /^([a-z]+)(\d+)(?:m(\d+))?/.exec(match) ?? []; return ({ qm: 0, ef: 1, qf: 2, sf: 3, f: 4 }[level] ?? 9) * 1e6 + (b ? +a * 1e3 + +b : +a) }
