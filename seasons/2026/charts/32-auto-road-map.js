import { d3, choose, memory, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { field, toBlue } from '../../../lib/field.js'
import { groupBy, matchOrder, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-32',
  title: 'Which way does a strong robot drive in auto?',
  question: 'Which way did one robot drive in auto, match after match, and which run scored the most?',
  form: 'Travel map',
  family: 'field',
  data: ['auto_paths_3128.csv', 'scouting_3128.csv'],
  scope: 'Curie division 2026, the eight robots with the most auto fuel, all their qualification matches with a drawn path',
  shape: '[{ team, average, runs: [{ match, fuel, path: [{ x, y }], best }] }] one row per robot, best auto first',
  read: 'Every line is the route of the same robot in one match, drawn by a scout and smoothed a little here. The dot is the start. Red matches are turned around so that all routes start on the left. The strong line is the match with the most auto fuel; the bars show all matches. Where lines lie on top of each other, the robot repeats itself, and a partner can plan around it. Fuel is estimated by scouts (shots times accuracy) and usually a bit low.',
  adapt: 'Fill the list with your next partners: change SHOW or sort by something else in prepare(). Any path in metres works.',
}

const SHOW = 8, MIN_RUNS = 6, SEEN = 9.3   // robots, matches, metres of field to draw

export function prepare({ auto_paths_3128, scouting_3128 }, season) {
  const fuel = new Map(scouting_3128.map((r) => [`${r.match} ${r.team} ${r.scouter}`, r.auto_fuel_scored_est]))
  const runs = [...groupBy(auto_paths_3128, (r) => `${r.match} ${r.team} ${r.scouter}`)].filter(([key]) => fuel.get(key) != null)
    .map(([key, g]) => ({ match: g[0].match, team: g[0].team, fuel: fuel.get(key), path: g.map((r) => toBlue(season, { x: r.x_m, y: r.y_m, alliance: r.alliance }, { turn: true })) }))
  const teams = [...groupBy(uniqueBy(runs, (r) => `${r.match} ${r.team}`), 'team')].filter(([, g]) => g.length >= MIN_RUNS).map(([team, g]) => {
    const top = d3.greatest(g, (r) => r.fuel)
    return { team, average: mean(g.map((r) => r.fuel)), runs: d3.sort(g, (r) => matchOrder(r.match)).map((r) => ({ ...r, best: r === top })) }
  })
  return d3.sort(teams, (d) => -d.average).slice(0, SHOW)
}

/** The blue half and one metre more, because some robots cross the centre line. */
const startSide = (season) => ({ ...season, field: { ...season.field, lengthM: 2 * SEEN, elements: season.field.elements.filter((e) => e.key !== 'neutral_zone') } })

export function draw(el, rows, { season }) {
  const small = (el.clientWidth || 720) < 560, state = memory(el, { team: rows[0].team }), robot = rows.find((d) => d.team === state.team), n = robot.runs.length
  const f = field(el, startSide(season), { half: 'blue', maxHeight: small ? 360 + 30 + n * 17 : 510, margin: small ? { bottom: 30 + n * 17 } : { right: 206 }, labels: { blue_hub: 'Hub', blue_tower: 'Tower' } })
  choose(f, { label: 'Robot', options: rows.map((d) => d.team), value: robot.team }, (team) => { state.team = team; draw(el, rows, { season }) })
  legend(f, [{ label: 'best match', color: C.s2, shape: 'line' }, { label: 'other matches', color: C.s1, shape: 'line' }])

  const line = d3.line((p) => f.X(p.x), (p) => f.Y(p.y)).curve(d3.curveBasis), runs = d3.sort(robot.runs, (r) => +r.best), color = (r) => (r.best ? C.s2 : C.s1)
  const road = f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').selectAll('path').data(runs).join('path')
    .attr('d', (r) => line(r.path)).attr('stroke', color).attr('stroke-width', (r) => (r.best ? 4 : small ? 1.2 : 1.8)).attr('stroke-opacity', (r) => (r.best ? 1 : 0.55)).attr('pointer-events', 'stroke')
  f.g.append('g').selectAll('circle').data(runs).join('circle').attr('cx', (r) => f.X(r.path[0].x)).attr('cy', (r) => f.Y(r.path[0].y)).attr('r', (r) => (r.best ? 6 : 4.5)).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 1.5)

  const list = f.g.append('g').attr('transform', small ? `translate(0,${f.h + 34})` : `translate(${f.w + 22},34)`), step = small ? 17 : 27, room = small ? f.w - 82 : 206 - 22 - 82
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.runs, (r) => r.fuel))], [0, room])
  list.append('text').attr('class', 'soft').attr('y', -14).text('Fuel scored in auto')
  const row = list.selectAll('g').data(robot.runs).join('g').attr('transform', (r, i) => `translate(0,${i * step})`), thick = small ? 11 : 16
  row.append('text').attr('y', thick / 2 + 4).attr('class', (r) => (r.best ? 'strong' : null)).text((r) => r.match)
  row.append('path').attr('d', (r) => bar(44, 0, Math.max(1, x(r.fuel)), thick)).attr('fill', color)
  row.append('text').attr('class', (r) => (r.best ? 'strong' : null)).attr('x', (r) => 49 + x(r.fuel)).attr('y', thick / 2 + 4).text((r) => fmt.int(r.fuel))
  const content = (r) => ({ title: `${r.team} in ${r.match}`, rows: [['Auto fuel', fmt.int(r.fuel), color(r)]] })
  tip(road, content)
  tip(row, content)
}

export function takeaway(rows, season) {
  const lead = rows[0], best = lead.runs.find((r) => r.best), left = lead.runs.filter((r) => r.path[0].y > season.field.widthM / 2).length, right = lead.runs.length - left
  const times = (n) => `${n} ${n === 1 ? 'time' : 'times'}`, sides = left && right ? `It can start on both sides of the hub: ${times(left)} on the left and ${times(right)} on the right.` : `It started on the ${left ? 'left' : 'right'} side of the hub every time.`
  return `${lead.team} scores about ${fmt.int(lead.average)} fuel in auto, ${fmt.int(lead.average - rows[1].average)} more than ${rows[1].team} in second. ${sides} Its best run, ${best.match}, brought ${fmt.int(best.fuel)}.`
}
