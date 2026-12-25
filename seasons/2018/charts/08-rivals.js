import { d3, frame, xAxis, yAxis, endLabels, crosshair, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2018-08',
  title: 'When did one rival pass the other?',
  question: 'Which of two strong teams was ahead, by how much, and when did the lead change?',
  form: 'Difference area',
  family: 'time',
  data: ['epa_history.csv', 'teams.csv'],
  scope: 'Steampunk (1577) and Orbit (1690) from Israel, the first 66 matches of their 2018 season',
  shape: '[{ match, a, b, nameA, nameB }] one row per match number, a and b are the two ratings',
  read: 'Each line is a team’s rating after each match it played: the points it adds per match (EPA, worked out from official scores). The filled gap shows who leads and by how much. A ring marks a change of leader. A rating starts as a guess from last season, so it moves fast in the first matches.',
  adapt: 'Put any two teams in RIVALS, for example yours and your next opponent.',
}

const RIVALS = [1577, 1690]

export function prepare({ epa_history, teams }) {
  const [a, b] = RIVALS.map((team) => epa_history.filter((r) => r.team === team).map((r) => r.epa))
  const [nameA, nameB] = RIVALS.map((team) => `${team} ${teams.find((t) => t.team === team)?.name ?? ''}`.trim())
  return d3.range(Math.min(a.length, b.length)).map((i) => ({ match: i + 1, a: a[i], b: b[i], nameA, nameB }))
}

/** Matches where the lines cross, worked out between the two matches around it. */
function crossings(rows) {
  return d3.pairs(rows).filter(([p, q]) => (p.a - p.b) * (q.a - q.b) < 0).map(([p, q]) => {
    const t = (p.a - p.b) / (p.a - p.b - (q.a - q.b)), value = p.a + t * (q.a - p.a)
    return { match: p.match + t, a: value, b: value, after: q.match, leader: q.a > q.b ? q.nameA : q.nameB }
  })
}

export function draw(el, rows) {
  const { nameA, nameB } = rows[0], phone = (el.clientWidth || 720) < 500, team = (name) => name.split(' ')[0]
  const f = frame(el, { height: 390, margin: { top: 26, right: phone ? 48 : 116, left: 42 } })
  const x = d3.scaleLinear([1, rows.length], [0, f.w]), y = d3.scaleLinear(d3.extent(rows.flatMap((d) => [d.a, d.b])), [f.h, 0]).nice()
  const COLOR = { [nameA]: C.s1, [nameB]: C.s2 }
  xAxis(f, x, { label: 'Matches played this season' })
  yAxis(f, y, { label: 'Points added per match (EPA)' }).select('.axis-label').attr('y', -13)   // clear of the top number

  // cut the gap at every crossing, so each piece has one leader and one colour
  const changes = crossings(rows), all = d3.sort([...rows, ...changes], (d) => d.match), edges = [0, ...changes.map((c) => all.indexOf(c)), all.length - 1]
  const pieces = d3.pairs(edges).map(([i, j]) => { const points = all.slice(i, j + 1), mid = points.reduce((m, p) => m + p.a - p.b, 0); return { points, leader: mid > 0 ? nameA : nameB } })
  const area = d3.area((d) => x(d.match), (d) => y(d.a), (d) => y(d.b))
  f.g.append('g').selectAll('path').data(pieces).join('path').attr('d', (p) => area(p.points)).attr('fill', (p) => COLOR[p.leader]).attr('fill-opacity', 0.28)
  for (const [key, name] of [['a', nameA], ['b', nameB]]) {
    f.g.append('path').datum(rows).attr('d', d3.line((d) => x(d.match), (d) => y(d[key]))).attr('fill', 'none').attr('stroke', COLOR[name]).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  }

  const rings = f.g.append('g').selectAll('g').data(changes).join('g').attr('transform', (d) => `translate(${x(d.match)},${y(d.a)})`)
  rings.append('path').attr('stroke', C.ink2).attr('d', 'M0,7V34')
  rings.append('circle').attr('r', 6).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 1.5)
  const early = (d) => x(d.match) < 80   // near the left edge the words start at the ring, clear of the steep line
  rings.append('text').attr('class', 'strong halo').attr('text-anchor', (d) => (early(d) ? 'start' : 'middle')).attr('x', (d) => (early(d) ? -6 : 0)).attr('y', 47).text((d) => `${team(d.leader)} leads`)
  rings.append('text').attr('class', 'soft halo').attr('text-anchor', (d) => (early(d) ? 'start' : 'middle')).attr('x', (d) => (early(d) ? -6 : 0)).attr('y', 61).text((d) => `match ${d.after}`)
  const last = rows.at(-1)
  endLabels(f, [{ name: nameA, value: last.a }, { name: nameB, value: last.b }], { y: (d) => y(d.value), color: (d) => COLOR[d.name], text: (d) => (phone ? team(d.name) : d.name), gap: 15 })
  crosshair(f, { xs: rows.map((d) => d.match), x, dots: (_, i) => [{ y: y(rows[i].a), color: COLOR[nameA] }, { y: y(rows[i].b), color: COLOR[nameB] }] },
    (match, i) => ({ title: `After match ${match}`, rows: [[nameA, fmt.one(rows[i].a), COLOR[nameA]], [nameB, fmt.one(rows[i].b), COLOR[nameB]], ['Gap', fmt.one(Math.abs(rows[i].a - rows[i].b))]] }))
}

export function takeaway(rows) {
  const changes = crossings(rows), gap = (d) => Math.abs(d.a - d.b), early = changes.length ? rows.filter((d) => d.match < changes[0].match) : rows, widest = d3.greatest(early, gap), start = rows[0].a > rows[0].b ? rows[0].nameA : rows[0].nameB
  if (!changes.length) return `${start} led all season, by up to ${fmt.int(gap(widest))} points.`
  const story = changes.map((c) => `${c.leader} took the lead at match ${c.after}`).join(', then ')
  return `${start} started ahead, by up to ${fmt.int(gap(widest))} points a match. ${story}. After ${rows.length} matches the gap was ${fmt.one(gap(rows.at(-1)))}.`
}
