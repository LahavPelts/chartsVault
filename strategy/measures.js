// The calculations behind the Strategy page. Everything here works on plain tables and knows nothing about one game:
// what a season's files mean is written in strategy/seasons/<year>.js. docs/STRATEGY.md explains the idea in words.
import { groupBy, sortBy, matchOrder } from '../lib/data.js'
import { mean, median, quantile, sd, meanInterval, rateInterval, correlation, linearFit, multiFit } from '../lib/stats.js'

export const known = (v) => typeof v === 'number' && Number.isFinite(v)
const add = (...v) => (v.every(known) ? v.reduce((a, b) => a + b, 0) : null)
const avg = (list) => { const v = list.filter(known); return v.length ? mean(v) : null }
const id = (r) => `${r.event} ${r.match} ${r.team}`

// ───────────────────────── reading ─────────────────────────
/** Turns the rows of one scouting file into sheets that look the same in every season. */
export function readSheets(source, rows) {
  return rows.map((r, i) => {
    const s = source.sheet(r)
    return { source: source.id, line: i + 2, scout: null, match: null, alliance: null, n: {}, auto: null, teleop: null, endgame: null, trouble: null, noShow: null, defense: null, unsure: false, ...s, team: s.team === null || s.team === undefined ? null : +s.team, total: add(s.auto, s.teleop, s.endgame) }
  })
}
/** Who was really on the field: Map of "event match team" -> { alliance, station }. */
export function lineups(matches) {
  const out = new Map()
  for (const m of matches) [m.team1, m.team2, m.team3].forEach((team, i) => { if (team) out.set(`${m.event} ${m.match} ${team}`, { alliance: m.alliance, station: i + 1 }) })
  return out
}
const most = (v) => { const n = new Map(); for (const x of v) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }
/** What several sheets say together: numbers are averaged, yes or no needs at least half of the sheets, words go by majority. */
function together(values) {
  const v = values.filter((x) => x !== null && x !== undefined)
  if (!v.length) return null
  if (v.every(known)) return mean(v)
  if (v.every((x) => typeof x === 'boolean')) return v.filter(Boolean).length >= v.length / 2
  return most(v)
}
/** One row per robot per match: several sheets of the same robot become one. Sheets that cannot be right are left out. */
export function observations(sheets, lineup) {
  const events = new Set([...lineup.keys()].map((k) => k.split(' ')[0]))
  const good = sheets.filter((s) => s.team && !s.noShow && (!s.match || !events.has(s.event) || lineup.has(id(s))))
  const rows = good.filter((s) => !s.match).map((s) => ({ ...s, sheets: 1 }))
  for (const g of groupBy(good.filter((s) => s.match), id).values()) {
    const keys = [...new Set(g.flatMap((s) => Object.keys(s.n)))]
    const other = Object.keys(g[0]).filter((k) => !['n', 'trouble', 'source', 'line', 'scout', 'event', 'match', 'team', 'alliance'].includes(k)), said = g.filter((s) => s.trouble !== null)
    rows.push({ ...g[0], ...Object.fromEntries(other.map((k) => [k, together(g.map((s) => s[k]))])), sheets: g.length, auto: avg(g.map((s) => s.auto)), teleop: avg(g.map((s) => s.teleop)), endgame: avg(g.map((s) => s.endgame)), total: avg(g.map((s) => s.total)),
      n: Object.fromEntries(keys.map((k) => [k, avg(g.map((s) => s.n[k]))])),
      trouble: said.length ? (said.filter((s) => s.trouble.length).length >= said.length / 2 ? [...new Set(said.flatMap((s) => s.trouble))] : []) : null, unsure: g.some((s) => s.unsure) })
  }
  return rows.sort((a, b) => (a.match && b.match ? matchOrder(a.match) - matchOrder(b.match) : 0))
}

// ───────────────────────── ratings ─────────────────────────
/** The rating of a team: EPA where the season has it, otherwise OPR (2024). */
export const ratingName = (teams) => (teams.some((t) => known(t.epa)) ? 'EPA' : 'OPR')
export function rated(teams) {
  const by = ratingName(teams) === 'EPA' ? 'epa' : 'opr'
  return teams.map((t) => ({ ...t, rating: t[by] ?? null, ratingAuto: t[`auto_${by}`] ?? null, ratingTeleop: t[`teleop_${by}`] ?? null, ratingEndgame: t[`endgame_${by}`] ?? null }))
}
/** Share of the others that this value beats, 0 to 1. Half of a tie counts. */
export function beats(value, others) {
  const v = others.filter(known)
  if (!known(value) || v.length < 2) return null
  return (v.filter((x) => x < value).length + (v.filter((x) => x === value).length - 1) / 2) / (v.length - 1)
}
/** Why a rating is high or low: every part next to the average of the field, biggest advantage first. */
export function reasons(team, field, parts) {
  return parts.map((p) => {
    const all = field.map((t) => t[p.key]).filter(known), value = team[p.key], m = mean(all), s = sd(all)
    return { ...p, value, average: m, best: Math.max(...all), beats: beats(value, all), lead: known(value) && s ? (value - m) / s : null }
  }).filter((p) => known(p.value) && p.lead !== null).sort((a, b) => b.lead - a.lead)
}

// ───────────────────────── one team ─────────────────────────
const middle = (v) => { const a = v.filter(known); return a.length ? { n: a.length, mean: mean(a), median: median(a), low: quantile(a, 0.25), high: quantile(a, 0.75), worst: Math.min(...a), best: Math.max(...a), sd: a.length > 1 ? sd(a) : null, interval: a.length > 1 ? meanInterval(a) : null } : null }

/** What the opponents scored compared with what was predicted for them, per match of this team. Below 0: they scored less than expected. */
export function againstExpectation(matches, team) {
  const at = groupBy(matches, (m) => `${m.event} ${m.match}`), level = new Map()
  const miss = (m) => (known(m.pred_score) && known(m.score) && m.score > 0 ? m.score - (m.foul ?? 0) - m.pred_score : null)
  for (const [event, g] of groupBy(matches, 'event')) level.set(event, avg(g.map(miss)) ?? 0) // whole events can score above their predictions
  return matches.filter((m) => [m.team1, m.team2, m.team3].includes(team)).map((m) => {
    const other = at.get(`${m.event} ${m.match}`).find((o) => o.alliance !== m.alliance), d = other ? miss(other) : null
    return { event: m.event, match: m.match, diff: d === null ? null : d - level.get(m.event) }
  }).filter((d) => d.diff !== null)
}
/** Everything the page says about one robot at one event. `seen` are its observations, `matches` the event's official rows. */
export function profile({ team, seen, everyone, matches }) {
  const mine = seen.filter((r) => r.team === team), own = sortBy(matches.filter((m) => [m.team1, m.team2, m.team3].includes(team)), (m) => matchOrder(m.match))
  const spread = (r) => { const m = middle(r); return m && m.n > 2 && m.mean > 0 && m.sd !== null ? m.sd / m.mean : null }
  const byTeam = groupBy(everyone, 'team'), field = [...byTeam].filter(([, g]) => g.length > 2)
  const total = middle(mine.map((r) => r.total)), part = (k) => { const m = middle(mine.map((r) => r[k])); return m && { ...m, beats: beats(m.mean, field.map(([, g]) => avg(g.map((r) => r[k])))) } }
  const cv = spread(mine.map((r) => r.total)), troubleKnown = mine.filter((r) => r.trouble !== null), broke = troubleKnown.filter((r) => r.trouble.length)
  const defenseKnown = mine.filter((r) => r.defense !== null && r.match), defended = new Set(defenseKnown.filter((r) => r.defense).map((r) => r.match)), against = againstExpectation(matches, team)
  const split = (yes) => { const v = against.filter((d) => defended.has(d.match) === yes).map((d) => d.diff); return v.length ? { n: v.length, mean: mean(v), interval: v.length > 1 ? meanInterval(v) : null } : null }
  const scored = mine.filter((r) => known(r.total) && r.match), fit = scored.length > 3 ? linearFit(scored.map((_, i) => i), scored.map((r) => r.total)) : null, half = Math.floor(scored.length / 2)
  return {
    team, matches: own, seen: mine, total: total && { ...total, beats: beats(total.mean, field.map(([, g]) => avg(g.map((r) => r.total)))) }, auto: part('auto'), teleop: part('teleop'), endgame: part('endgame'),
    autoScored: middle(mine.map((r) => (known(r.auto) ? (r.auto > 0 ? 1 : 0) : null))),
    consistency: cv === null ? null : { cv, beats: 1 - beats(cv, field.map(([, g]) => spread(g.map((r) => r.total)))) },
    alliance: middle(own.filter((m) => m.score > 0).map((m) => m.score)),
    reliability: troubleKnown.length ? { matches: troubleKnown.length, failed: broke.length, rate: rateInterval(broke.length, troubleKnown.length), kinds: broke.flatMap((r) => r.trouble.map((t) => ({ match: r.match, what: t }))) } : null,
    defense: { known: defenseKnown.length, played: defended.size, all: against.length ? { n: against.length, mean: mean(against.map((d) => d.diff)), interval: against.length > 1 ? meanInterval(against.map((d) => d.diff)) : null } : null, when: split(true), otherwise: split(false) },
    trend: scored.length > 5 ? { perMatch: fit?.slope ?? null, first: mean(scored.slice(0, half).map((r) => r.total)), last: mean(scored.slice(-half).map((r) => r.total)), sure: Math.abs(correlation(scored.map((_, i) => i), scored.map((r) => r.total))) > 2 / Math.sqrt(scored.length) } : null,
  }
}

// ───────────────────────── robot design ─────────────────────────
/** One row per robot: what it is (pit sheets), what it was seen doing, and how good it was. */
export function designs(season, pitRows, teams, seen) {
  const rate = new Map(rated(teams).map((t) => [`${t.event} ${t.team}`, t])), out = new Map(), watched = groupBy(seen, (r) => `${r.event} ${r.team}`)
  const row = (event, team) => { const k = `${event} ${team}`; if (!out.has(k)) out.set(k, { event, team, d: {}, from: {} }); return out.get(k) }
  for (const pit of season.pits ?? []) for (const r of pitRows[pit.file] ?? []) {
    if (!r.team) continue
    const o = row(r.event, +r.team), facts = pit.robot(r)
    for (const [k, v] of Object.entries(facts)) if (v !== null && v !== undefined && v !== '' && o.d[k] === undefined) { o.d[k] = v; o.from[k] = pit.by }
  }
  if (season.observed) for (const [k, g] of watched) {
    if (g.length < 3) continue // three matches before we say what a robot can do
    const o = row(g[0].event, g[0].team)
    for (const [key, v] of Object.entries(season.observed(g))) if (v !== null && v !== undefined && o.d[key] === undefined) { o.d[key] = v; o.from[key] = 'seen in matches' }
  }
  return [...out.values()].map((o) => { const t = rate.get(`${o.event} ${o.team}`); return { ...o, name: t?.name ?? '', rating: t?.rating ?? null, info: t ?? null } })
}
/** The same team can be in the list for several events: keep its best-documented entry. */
export const oncePerTeam = (rows) => [...groupBy(rows, 'team').values()].map((g) => g.reduce((a, b) => (Object.keys(b.d).length > Object.keys(a.d).length ? b : a)))
/** Ratings compare only inside one event, so every robot is measured against its own event: 0 is average, +1 is one standard deviation better. */
export function levelled(rows, teams) {
  const stat = new Map([...groupBy(rated(teams), 'event')].map(([e, g]) => { const v = g.map((t) => t.rating).filter(known); return [e, { m: mean(v), s: sd(v) }] }))
  return rows.map((r) => { const q = stat.get(r.event); return { ...r, level: known(r.rating) && q?.s ? (r.rating - q.m) / q.s : null } })
}
/** For a choice: the level of the robots with each answer. For a number: how the level moves with it. */
export function designEffect(rows, feature) {
  const has = rows.filter((r) => r.d[feature.key] !== undefined && known(r.level))
  if (feature.type === 'number') {
    const x = has.map((r) => +r.d[feature.key]), y = has.map((r) => r.level)
    return { rows: has, r: has.length > 4 ? correlation(x, y) : null, fit: has.length > 4 ? linearFit(x, y) : null }
  }
  return { rows: has, groups: [...groupBy(has, (r) => String(r.d[feature.key]))].map(([value, g]) => ({ value, n: g.length, ...(g.length > 1 ? meanInterval(g.map((r) => r.level)) : { mean: g[0].level, low: null, high: null }), rows: g })).sort((a, b) => b.mean - a.mean) }
}
/** Which answers are more common among the best quarter of the robots than among the others. */
export function whatTheBestShare(rows, features) {
  const ok = rows.filter((r) => known(r.level)), out = []
  for (const f of features.filter((q) => q.type !== 'number')) {
    const has = ok.filter((r) => r.d[f.key] !== undefined); if (has.length < 20) continue
    const cut = quantile(has.map((r) => r.level), 0.75), best = has.filter((r) => r.level >= cut), rest = has.filter((r) => r.level < cut)
    for (const value of new Set(has.map((r) => String(r.d[f.key])))) {
      if (f.type === 'yes' && value !== '1') continue
      const a = best.filter((r) => String(r.d[f.key]) === value).length, b = rest.filter((r) => String(r.d[f.key]) === value).length
      if (a + b < 5) continue
      const p = a / best.length, q = b / rest.length, all = (a + b) / has.length, error = Math.sqrt(all * (1 - all) * (1 / best.length + 1 / rest.length))
      out.push({ feature: f, value, best: p, rest: q, gap: p - q, nBest: best.length, nRest: rest.length, sure: error > 0 && Math.abs(p - q) > 1.96 * error })
    }
  }
  return out.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
}

// ───────────────────────── scouting quality ─────────────────────────
/** Which robot-matches have a sheet with something on it. Only the matches between the first and the last scouted one are expected. */
export function coverage(sheets, matches) {
  const qual = matches.filter((m) => m.level === 'qm'), withMatch = sheets.filter((s) => s.match), numbers = withMatch.filter((s) => /^qm\d+$/.test(s.match)).map((s) => +s.match.slice(2)), last = Math.min(numbers.length ? quantile(numbers, 1) : 0, Math.max(0, ...qual.map((m) => m.num)))
  const have = groupBy(withMatch.filter((s) => s.noShow || known(s.total) || Object.values(s.n).some(known)), id), cells = []
  for (const m of sortBy(qual.filter((q) => q.num <= last), 'num')) [m.team1, m.team2, m.team3].forEach((team, i) => cells.push({ event: m.event, match: m.match, num: m.num, alliance: m.alliance, station: i + 1, team, sheets: have.get(`${m.event} ${m.match} ${team}`)?.length ?? 0 }))
  return { cells, expected: cells.length, found: cells.filter((c) => c.sheets).length, missing: cells.filter((c) => !c.sheets) }
}
/** Scouted against official totals, for alliances where all three robots have a sheet. */
export function againstOfficial(season, seen, matches) {
  const by = groupBy(seen.filter((r) => r.match), (r) => `${r.event} ${r.match}`), checks = season.checks ?? []
  const rows = matches.flatMap((m) => {
    if (!(m.score > 0)) return []
    const three = (by.get(`${m.event} ${m.match}`) ?? []).filter((r) => [m.team1, m.team2, m.team3].includes(r.team))
    if (three.length !== 3) return []
    return checks.flatMap((c) => { const scouted = add(...three.map((r) => r.n[c.key] ?? null)), official = c.official(m); return known(scouted) && known(official) ? [{ event: m.event, match: m.match, alliance: m.alliance, check: c.key, scouted, official, miss: scouted - official, robots: three }] : [] })
  })
  const summary = checks.map((c) => { const g = rows.filter((r) => r.check === c.key), off = g.reduce((a, r) => a + r.official, 0); return { ...c, n: g.length, share: off ? g.reduce((a, r) => a + r.scouted, 0) / off : null, miss: g.length ? mean(g.map((r) => Math.abs(r.miss))) : null, bias: g.length ? mean(g.map((r) => r.miss)) : null, exact: g.length ? g.filter((r) => Math.abs(r.miss) < 0.5).length / g.length : null, usual: g.length ? mean(g.map((r) => r.official)) : null } }).filter((c) => c.n)
  return { rows, summary }
}
/** How each scout does: the misses of the alliances they worked on, split between the three scouts, and how often another scout agrees. */
export function scouts(sheets, official, main) {
  const named = sheets.filter((s) => s.scout), who = new Map([...groupBy(named.filter((s) => s.match), id)].map(([k, g]) => [k, g.map((s) => s.scout)])), use = official.rows.filter((r) => r.check === main)
  const list = [...new Set(named.map((s) => s.scout))], at = new Map(list.map((s, i) => [s, i])), X = [], y = [], missed = new Map(list.map((s) => [s, []]))
  for (const r of use) {
    const crew = r.robots.map((q) => who.get(id(q))).filter(Boolean); if (crew.length !== 3) continue
    const row = Array(list.length).fill(0)
    for (const c of crew) for (const s of c) row[at.get(s)] += 1 / c.length
    for (const s of new Set(crew.flat())) missed.get(s).push(Math.abs(r.miss))
    X.push(row); y.push(r.miss)
  }
  const coef = X.length > list.length ? multiFit(X, y, { ridge: 3 }).coef : null
  return list.map((s, i) => { const own = named.filter((q) => q.scout === s), m = missed.get(s); return { scout: s, sheets: own.length, unsure: own.filter((q) => q.unsure).length, alliances: m.length, miss: m.length ? mean(m) : null, lean: coef && m.length >= 5 ? coef[i + 1] : null } }).sort((a, b) => b.sheets - a.sheets)
}
/** Two sheets for the same robot in the same match: from two scouts of one team, or from two teams. */
export function comparePairs(sheets, key, close = 1) {
  const out = []
  for (const g of groupBy(sheets.filter((s) => s.match && s.team && !s.noShow && known(s.n[key])), id).values()) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) out.push({ event: g[i].event, match: g[i].match, team: g[i].team, a: g[i], b: g[j], x: g[i].n[key], y: g[j].n[key], diff: Math.abs(g[i].n[key] - g[j].n[key]) })
  return { pairs: out.sort((a, b) => b.diff - a.diff), same: out.length ? out.filter((p) => p.diff === 0).length / out.length : null, near: out.length ? out.filter((p) => p.diff <= close).length / out.length : null, average: out.length ? mean(out.map((p) => p.diff)) : null }
}
/** Sheets that deserve a second look, each with the reason. level 2: cannot be right, 1: unlikely. */
export function suspicious(season, sheets, matches, lineup, official) {
  const out = [], flag = (s, level, why) => out.push({ level, why, event: s.event, match: s.match, team: s.team, scout: s.scout, source: s.source, line: s.line, sheet: s })
  const events = new Set(matches.map((m) => m.event)), played = new Set(matches.map((m) => `${m.event} ${m.match}`)), fields = season.fields ?? []
  for (const s of sheets) {
    if (!s.team) { flag(s, 2, 'No team number'); continue }
    if (s.match && events.has(s.event)) {
      const at = lineup.get(id(s))
      if (!played.has(`${s.event} ${s.match}`)) flag(s, 2, `There is no match ${s.match}`)
      else if (!at) flag(s, 2, `Team ${s.team} did not play in ${s.match}`)
      else if (s.alliance && at.alliance !== s.alliance) flag(s, 2, `Written as ${s.alliance}, but played on ${at.alliance}`)
    } else if (!s.match) continue
    for (const f of fields) {
      const v = s.n[f.key]; if (!known(v)) continue
      if (v < 0) flag(s, 2, `${f.label}: ${v} is below zero`)
      else if (f.most !== undefined && v > f.most) flag(s, 2, `${f.label}: ${v}, far more than any robot does (${f.most} at most)`)
    }
    if (s.noShow && s.total > 0) flag(s, 2, `Marked as absent, but has ${s.total} points`)
  }
  // far from what this robot does in its other matches
  for (const f of fields) for (const g of groupBy(sheets.filter((s) => s.match && s.team && !s.noShow && known(s.n[f.key])), (s) => `${s.source} ${s.event} ${s.team}`).values()) {
    if (g.length < 6) continue
    const v = g.map((s) => s.n[f.key]), m = median(v), width = Math.max(1.4826 * median(v.map((x) => Math.abs(x - m))), Math.sqrt(Math.max(m, 1)), f.step ?? 1)
    for (const s of g) { const z = (s.n[f.key] - m) / width; if (Math.abs(z) > 4) flag(s, 1, `${f.label}: ${round(s.n[f.key])}, this robot usually has ${round(m)}`) }
  }
  // two sheets for one robot that do not agree
  for (const g of groupBy(sheets.filter((s) => s.match && s.team && !s.noShow), (s) => `${s.source} ${id(s)}`).values()) if (g.length > 1) for (const f of fields.filter((q) => q.main)) {
    const v = g.map((s) => s.n[f.key]).filter(known), lo = Math.min(...v), hi = Math.max(...v)
    if (v.length > 1 && hi - lo > Math.max(2 * (f.step ?? 1), 0.5 * hi)) flag(g[0], 1, `${f.label}: ${g.length} sheets say ${v.map(round).join(' and ')}`)
  }
  // the alliance does not add up to the official result
  for (const c of official.summary) {
    const g = official.rows.filter((r) => r.check === c.key), s = 1.4826 * median(g.map((r) => Math.abs(r.miss - median(g.map((q) => q.miss))))) || c.miss || 1, m = median(g.map((r) => r.miss))
    for (const r of g) if (Math.abs(r.miss - m) > Math.max(4 * s, 3 * (c.step ?? 1))) out.push({ level: 1, why: `${c.label}: the three sheets add up to ${round(r.scouted)}, official ${round(r.official)}`, event: r.event, match: r.match, team: null, teams: r.robots.map((q) => q.team), alliance: r.alliance, scout: r.robots.map((q) => q.scout).filter(Boolean).join(', ') || null, source: r.robots[0].source, line: null })
  }
  return out.sort((a, b) => b.level - a.level || matchOrder(a.match ?? '') - matchOrder(b.match ?? ''))
}
const round = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))
/** How far we can trust the average of each robot. `enough` is the number of matches you ask for. */
export function confidence(seen, flags, teams, { enough = 6 } = {}) {
  const flagged = new Set(flags.filter((f) => f.team).map((f) => `${f.match} ${f.team}`)), by = groupBy(seen, 'team')
  return [...new Set([...teams.map((t) => t.team), ...by.keys()])].map((team) => {
    const g = by.get(team) ?? [], v = g.map((r) => r.total).filter(known), i = v.length > 1 ? meanInterval(v) : null, off = i ? (i.high - i.low) / 2 : null, bad = g.filter((r) => flagged.has(`${r.match} ${team}`)).length
    const wide = off === null ? null : off / Math.max(Math.abs(i.mean), 1)
    const level = v.length < Math.min(enough, 3) || off === null ? 'none' : v.length < enough ? 'low' : wide <= 0.25 && bad <= g.length * 0.1 ? 'high' : wide <= 0.5 ? 'medium' : 'low'
    const why = level === 'none' ? (v.length ? `only ${v.length} ${v.length === 1 ? 'match' : 'matches'}` : 'never scouted') : v.length < enough ? `${v.length} matches, you asked for ${enough}` : wide > 0.25 ? 'its matches differ a lot' : bad > g.length * 0.1 ? `${bad} of its sheets look odd` : 'enough matches, close together'
    return { team, n: v.length, mean: i?.mean ?? (v[0] ?? null), off, flagged: bad, unsure: g.filter((r) => r.unsure).length, level, why }
  }).sort((a, b) => a.n - b.n)
}
