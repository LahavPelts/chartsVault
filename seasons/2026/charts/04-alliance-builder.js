import { d3, frame, legend, bar, tip, choose, memory, C, fmt, cased } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-04',
  title: 'What if we pick these three?',
  question: 'How would an alliance of any three robots compare with the real playoff alliances?',
  form: 'Alliance builder',
  family: 'ranking',
  data: ['scouting_3128.csv', 'matches.csv'],
  scope: 'Curie division 2026, 124 qualification matches, 74 robots; the 8 alliances that played in the playoffs',
  shape: '[{ kind: robot or alliance, name, teams, values: { "Teleop fuel": 294.8, ... } }] robots first, then the real alliances',
  read: 'Choose three robots. Each bar adds up their averages for one job, one block per robot. The dashed line is the average of the eight real playoff alliances and the solid line is the highest of the eight for that job, added up the same way. For lost time a short bar is good and the solid line is the lowest: these are seconds in which a robot was stuck or broken. Nobody can add three top scorers perfectly, because they share the same fuel, so read a long bar as what is possible and not as a promise. Fuel is shots times accuracy, both judged by scouts.',
  adapt: 'List your own jobs in JOBS. Any average per robot works, as long as adding three of them makes sense.',
}

const EVENT = '2026cur', START = [6800, 1498, 5199]
const JOBS = {
  'Auto fuel': { value: (r) => r.auto_fuel_scored_est, unit: 'fuel per match' },
  'Teleop fuel': { value: (r) => r.tele_fuel_scored_est, unit: 'fuel per match' },
  'Fuel passed to partners': { value: (r) => r.auto_feeds + r.tele_feeds, unit: 'fuel per match' },
  'Defence': { value: (r) => r.defending_seconds, unit: 'seconds per match' },
  'Lost time': { value: (r) => r.out_of_action_seconds, unit: 'seconds per match, less is better', less: true },
}
const NAMES = Object.keys(JOBS), COLORS = [C.s1, C.s2, C.s3]

export function prepare({ scouting_3128, matches }) {
  const averages = (value) => Object.fromEntries(NAMES.map((n) => [n, (g) => mean(g.map(value(n)))]))
  // a few robots were scouted twice in one match, so first one row per match, then one per robot
  const perMatch = summarise(scouting_3128, ['team', 'match'], averages((n) => JOBS[n].value))
  const robots = summarise(perMatch, 'team', averages((n) => (r) => r[n])).map(({ team, ...values }) => ({ kind: 'robot', name: String(team), teams: [team], values }))
  const of = new Map(robots.map((r) => [r.teams[0], r.values])), seen = new Set()
  const playoffs = matches.filter((m) => m.event === EVENT && m.level !== 'qm').map((m) => [m.team1, m.team2, m.team3])
  // a substitute may join later, so an alliance is its line-up in its first playoff match
  const real = playoffs.filter((t) => !t.some((team) => seen.has(team)) && t.forEach((team) => seen.add(team)) === undefined)
  return [...sortBy(robots, (r) => r.teams[0], 'asc'), ...real.map((teams) => ({ kind: 'alliance', name: teams.join(', '), teams, values: Object.fromEntries(NAMES.map((n) => [n, sum(teams.map((t) => of.get(t)[n]))])) }))]
}

/** The three robots against the average and the best real alliance, one item per job. */
function compare(rows, teams) {
  const robots = teams.map((t) => rows.find((r) => r.kind === 'robot' && r.teams[0] === t)), real = rows.filter((r) => r.kind === 'alliance')
  return NAMES.map((name) => {
    const all = real.map((r) => r.values[name]), parts = robots.map((r) => r.values[name])
    return { name, parts, total: sum(parts), usual: mean(all), best: JOBS[name].less ? d3.min(all) : d3.max(all) }
  })
}

export function draw(el, rows) {
  const state = memory(el, { teams: START }), teams = rows.filter((r) => r.kind === 'robot').map((r) => r.teams[0]), step = 76
  const f = frame(el, { height: NAMES.length * step + 6, margin: { top: 6, bottom: 0, left: 4, right: 84 } })
  state.teams.forEach((team, i) => {
    const s = choose(f, { label: `Robot ${i + 1}`, value: team, options: teams.filter((t) => t === team || !state.teams.includes(t)) }, (v) => { state.teams = state.teams.with(i, v); draw(el, rows) })
    d3.select(s.node().parentNode).insert('i', 'span').style('width', '11px').style('height', '11px').style('border-radius', '2px').style('background', COLORS[i])
  })
  legend(f, [{ label: 'Average playoff alliance', color: C.ink2, shape: 'dash' }, { label: 'Best playoff alliance for this job', color: C.ink, shape: 'line' }])

  compare(rows, state.teams).forEach((d, i) => {
    const top = i * step, x = d3.scaleLinear([0, Math.max(d.total, d.best, d.usual, 1) * 1.02], [0, f.w]), y = top + 22, h = 22, g = f.g.append('g')
    g.append('text').attr('class', 'strong').attr('y', top + 12).style('font-size', '12px').text(d.name).append('tspan').attr('dx', 7).style('font-weight', 400).style('fill', C.ink2).text(JOBS[d.name].unit)
    const blocks = d.parts.map((value, j) => ({ value, j, from: sum(d.parts.slice(0, j)) }))
    const outer = d3.max(blocks.filter((b) => x(b.value) > 3), (b) => b.j)
    const marks = g.append('g').selectAll('path').data(blocks.filter((b) => x(b.value) >= 1)).join('path').attr('fill', (b) => COLORS[b.j])
      .attr('d', (b) => bar(x(b.from), y, Math.max(1, x(b.value) - 2), h, 'right', b.j === outer ? 3 : 0))
    cased(g.append('line').attr('class', 'ref').attr('x1', x(d.usual)).attr('x2', x(d.usual)).attr('y1', y - 5).attr('y2', y + h + 5).style('stroke-dasharray', '4 3'))
    g.append('line').attr('x1', x(d.best)).attr('x2', x(d.best)).attr('y1', y - 5).attr('y2', y + h + 5).attr('stroke', C.ink).attr('stroke-width', 2.5)
    g.append('text').attr('class', 'strong').attr('x', f.w + 10).attr('y', y + 4).style('font-size', '15px').text(fmt.int(d.total))
    g.append('text').attr('class', 'soft').attr('x', f.w + 10).attr('y', y + 18).text(`average ${fmt.int(d.usual)}`)
    g.append('text').attr('class', 'soft').attr('x', f.w + 10).attr('y', y + 31).text(`best ${fmt.int(d.best)}`)
    tip(marks, (b) => ({ title: `${state.teams[b.j]}: ${d.name.toLowerCase()}`, rows: [['This robot', fmt.one(b.value), COLORS[b.j]], ['All three', fmt.one(d.total)], ['Average playoff alliance', fmt.one(d.usual)], ['Best playoff alliance', fmt.one(d.best)]] }))
  })
}

export function takeaway(rows) {
  const fuel = compare(rows, START).find((d) => d.name === 'Teleop fuel'), change = fuel.total / fuel.usual - 1
  const best = d3.greatest(rows.filter((r) => r.kind === 'alliance'), (r) => r.values['Teleop fuel'])
  return `Together ${START.join(', ')} average ${fmt.int(fuel.total)} teleop fuel, ${fmt.pct(Math.abs(change))} ${change < 0 ? 'less' : 'more'} than a usual playoff alliance (${fmt.int(fuel.usual)}). The strongest real one, ${best.name}, added up to ${fmt.int(fuel.best)}.`
}
