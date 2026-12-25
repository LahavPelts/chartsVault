import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as D from '../lib/data.js'
import * as S from '../lib/stats.js'

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`)
const load = (p) => D.parseCsv(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'))

test('parseCsv handles quotes, blanks, numbers and line endings', () => {
  assert.deepEqual(D.parseCsv('team,name,auto\r\n254,"Cheesy, Poofs",12.5\r\n1690,"say ""hi""",\r\n'), [{ team: 254, name: 'Cheesy, Poofs', auto: 12.5 }, { team: 1690, name: 'say "hi"', auto: null }])
  assert.deepEqual(D.parseCsv('a,b\n"007",-1e3'), [{ a: '007', b: -1000 }])
  const rows = [{ a: 1, b: 'x,y' }, { a: null, b: 'q"q' }]
  assert.deepEqual(D.parseCsv(D.toCsv(rows)), rows)
})
test('reshaping', () => {
  const long = D.pivotLonger([{ t: 1, auto: 5, tele: 9 }], ['auto', 'tele'], { names: 'phase', values: 'pts' })
  assert.deepEqual(long, [{ t: 1, phase: 'auto', pts: 5 }, { t: 1, phase: 'tele', pts: 9 }])
  assert.deepEqual(D.pivotWider(long, { id: 't', names: 'phase', values: 'pts' }), [{ t: 1, auto: 5, tele: 9 }])
  assert.deepEqual(D.join([{ k: 1, a: 1 }, { k: 2, a: 2 }], [{ k: 1, b: 7 }], 'k'), [{ k: 1, b: 7, a: 1 }, { k: 2, a: 2 }])
  assert.equal(D.join([{ k: 1 }, { k: 2 }], [{ k: 1, b: 7 }], 'k', 'inner').length, 1)
  assert.deepEqual(D.uniqueBy([{ k: 1, v: 1 }, { k: 1, v: 2 }], 'k', 'last'), [{ k: 1, v: 2 }])
  assert.deepEqual(D.summarise([{ t: 1, v: 2 }, { t: 1, v: 4 }, { t: 2, v: 9 }], 't', { n: (g) => g.length, avg: (g) => S.mean(g.map((r) => r.v)) }), [{ t: 1, n: 2, avg: 3 }, { t: 2, n: 1, avg: 9 }])
  assert.deepEqual(D.rank([{ v: 5 }, { v: 9 }, { v: 9 }, { v: 1 }], 'v').map((r) => r.rank), [1, 1, 3, 4])
  assert.deepEqual(D.withinGroup([{ t: 1, v: 2 }, { t: 1, v: 4 }, { t: 2, v: 9 }], 't', 'v', 'm', D.rollingMean(2)).map((r) => r.m), [2, 3, 9])
  assert.deepEqual(['f1m1', 'qm10', 'sf2m1', 'qm2'].sort((a, b) => D.matchOrder(a) - D.matchOrder(b)), ['qm2', 'qm10', 'sf2m1', 'f1m1'])
  assert.equal(D.bin([0, 10, 20])(20), '10-20')
  assert.equal(D.robotRows([{ team1: 1, team2: 2, team3: 3, score: 5 }]).length, 3)
})
test('describing a column', () => {
  const a = [2, 4, 4, 4, 5, 5, 7, 9]
  near(S.mean(a), 5); near(S.median(a), 4.5); near(S.sd(a), 2.138089935); near(S.quantile(a, 0.9), 7.6); near(S.iqr(a), 1.5)
  near(S.mad([1, 1, 2, 2, 4, 6, 9]), 1.4826); near(S.gini([0, 0, 0, 10]), 0.75); near(S.gini([5, 5, 5]), 0)
  near(S.mean([1, null, '', 3, NaN]), 2)
  assert.deepEqual(S.percentRanks([10, 20, 20, 30]), [0, 0.5, 0.5, 1])
  assert.deepEqual(S.boxStats([1, 2, 3, 4, 100]).outliers, [100])
})
test('relationships', () => {
  const x = [1, 2, 3, 4, 5], y = [2.1, 3.9, 6.2, 7.8, 10.1], f = S.linearFit(x, y)
  near(f.slope, 1.99); near(f.intercept, 0.05); near(f.r2, 0.99734, 1e-4); near(S.correlation(x, y), Math.sqrt(f.r2), 1e-9)
  near(S.spearman([1, 2, 3], [10, 100, 1000]), 1)
  const m = S.multiFit([[1, 2], [2, 1], [3, 5], [4, 3], [5, 9]], [9, 8, 22, 18, 38].map((v) => v)); near(m.predict([3, 5]), 22, 0.6)
  const l = S.logisticFit([0, 1, 2, 3, 4, 5, 6, 7], [0, 0, 0, 1, 0, 1, 1, 1]); near(l.predict([3.5]), 0.5, 0.01); assert.ok(l.predict([7]) > 0.9)
  near(S.loess(x, x.map((v) => 2 * v), { span: 1 })[2], 6, 1e-9)
})
test('distributions and uncertainty', () => {
  near(S.normalCdf(1.96), 0.975, 1e-4); near(S.normalInv(0.975), 1.959964, 1e-5); near(S.normalInv(0.01), -2.326348, 1e-5)
  const k = S.kde([1, 2, 3, 4, 5]); let area = 0; for (let v = -10; v < 16; v += 0.01) area += k(v) * 0.01; near(area, 1, 1e-3)
  assert.deepEqual(S.ecdf([1, 1, 2]), [{ x: 1, p: 2 / 3 }, { x: 2, p: 1 }])
  const w = S.rateInterval(3, 3); near(w.low, 0.4385, 1e-3); near(w.high, 1)
  const i = S.meanInterval([10, 12, 14]); near(i.low, 7.032, 1e-2)
  assert.deepEqual(S.bootstrap([1, 2, 3], S.mean, { times: 50 }).samples, S.bootstrap([1, 2, 3], S.mean, { times: 50 }).samples)
  near(S.winChance(50, 10, 50, 10), 0.5, 1e-6); near(S.eloChange(1500, 1500, 1), 16)
})
test('structure', () => {
  const p = S.pca([[1, 2], [2, 4.1], [3, 5.9], [4, 8.2]]); assert.ok(p.explained[0] > 0.99); near(p.explained[0] + p.explained[1], 1, 1e-9)
  const c = S.kmeans([[0, 0], [0, 1], [9, 9], [9, 8]], 2); assert.equal(c.labels[0], c.labels[1]); assert.notEqual(c.labels[0], c.labels[2])
  const t = S.cluster([[0], [1], [10]]); assert.equal(t.items.length, 3); near(t.height, 9.5)
})
test('OPR rebuilds known robots exactly, and matches the published event ratings', () => {
  const truth = { 1: 10, 2: 20, 3: 30, 4: 5, 5: 8 }, sets = [[1, 2, 3], [1, 4, 5], [2, 4, 3], [5, 2, 1], [3, 5, 4], [1, 3, 5]]
  const o = S.opr(sets.map((teams) => ({ teams, score: teams.reduce((s, t) => s + truth[t], 0) }))); for (const t in truth) near(o.get(+t), truth[t], 1e-3)
  for (const [y, ev] of [[2019, '2019iscmp'], [2023, '2023iscmp'], [2025, '2025iscmp']]) {
    const rows = load(`seasons/${y}/data/matches.csv`).filter((m) => m.event === ev && m.level === 'qm').map((m) => ({ teams: [m.team1, m.team2, m.team3], score: m.score }))
    const mine = S.opr(rows); for (const t of load(`seasons/${y}/data/teams.csv`).filter((t) => t.event === ev)) near(mine.get(t.team), t.opr, 0.02)
  }
})
