// The Strategy page must read every season without inventing or losing anything.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseCsv } from '../lib/data.js'
import { SEASONS, season as load } from '../strategy/index.js'
import * as M from '../strategy/measures.js'

const read = (year, file) => parseCsv(fs.readFileSync(new URL(`../seasons/${year}/data/${file}`, import.meta.url), 'utf8'))
for (const year of SEASONS) {
  test(`strategy ${year}`, async () => {
    const s = await load(year), matches = read(year, 'matches.csv'), teams = read(year, 'teams.csv'), lineup = M.lineups(matches), events = new Set(matches.map((m) => m.event))
    assert.equal(s.year, year)
    const keys = new Set(s.design.map((d) => d.key)), fields = new Set(s.fields.map((f) => f.key)), checks = new Set(s.checks.map((c) => c.key))
    assert.equal(s.fields.filter((f) => f.main).length, 1, 'exactly one main field')
    for (const d of s.design) assert.ok(['choice', 'yes', 'number'].includes(d.type) && d.label && d.group, `design ${d.key}`)
    for (const p of s.parts) assert.ok(teams.some((t) => Number.isFinite(t[p.key])), `teams.csv has no numbers in ${p.key}`)
    let seenAll = []
    for (const source of s.scouting) {
      const rows = read(year, source.file), sheets = M.readSheets(source, rows)
      assert.equal(sheets.length, rows.length)
      for (const q of sheets) {
        for (const v of [q.auto, q.teleop, q.endgame, q.total, ...Object.values(q.n)]) assert.ok(v === null || Number.isFinite(v), `${source.file} line ${q.line}: ${v}`)
        assert.ok(q.trouble === null || Array.isArray(q.trouble), `${source.file} line ${q.line}: trouble`)
        assert.ok([true, false, null].includes(q.defense) && [true, false, null].includes(q.noShow) && typeof q.unsure === 'boolean', `${source.file} line ${q.line}: defense, noShow or unsure`)
        for (const k of Object.keys(q.n)) assert.ok(fields.has(k) || checks.has(k), `n.${k} is not in fields or checks`)
      }
      const seen = M.observations(sheets, lineup), known = seen.filter((r) => r.total !== null)
      assert.ok(known.length > 0.8 * seen.length, `${source.file}: only ${known.length} of ${seen.length} robot-matches have a total`)
      const official = M.againstOfficial(s, seen, matches)
      for (const c of official.summary) if (c.n >= 40 && c.usual > 1) assert.ok(c.share > 0.5 && c.share < 1.6, `${source.file}: ${c.key} is ${(100 * c.share).toFixed(0)}% of the official number`)
      const flags = M.suspicious(s, sheets, matches, lineup, official)
      assert.ok(flags.every((f) => f.why && !/NaN|undefined|null/.test(f.why)), 'a reason is broken')
      assert.ok(flags.length < 0.35 * sheets.length, `${source.file}: ${flags.length} flags on ${sheets.length} sheets`)
      M.scouts(sheets, official, s.fields.find((f) => f.main).key)
      seenAll = seenAll.concat(seen)
    }
    const pits = Object.fromEntries((s.pits ?? []).map((p) => [p.file, read(year, p.file)]))
    for (const pit of s.pits ?? []) for (const r of pits[pit.file]) for (const k of Object.keys(pit.robot(r))) assert.ok(keys.has(k), `${pit.file}: ${k} is not in design`)
    const robots = M.levelled(M.designs(s, pits, teams, seenAll), teams)
    for (const d of s.design) assert.ok(robots.some((r) => r.d[d.key] !== undefined), `no robot has ${d.key}`)
    for (const r of robots) for (const d of s.design) if (r.d[d.key] !== undefined) { if (d.type === 'number') assert.ok(Number.isFinite(r.d[d.key]), `${r.team} ${d.key}`); if (d.type === 'yes') assert.ok([0, 1].includes(r.d[d.key]), `${r.team} ${d.key} = ${r.d[d.key]}`) }
    const one = seenAll.find((r) => events.has(r.event))
    if (one) { const p = M.profile({ team: one.team, seen: seenAll.filter((r) => r.event === one.event), everyone: seenAll.filter((r) => r.event === one.event), matches: matches.filter((m) => m.event === one.event) }); assert.ok(p.total.n > 0) }
  })
}
