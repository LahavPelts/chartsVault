import { d3, frame, legend, tip, cat, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'
import { quantile, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2017-16',
  title: 'What does a top 10% robot look like?',
  question: 'How many points does a robot need to be better than 50%, 90% or 99% of the world, and where do they come from?',
  form: 'Percentile ladder',
  family: 'distribution',
  data: 'season_teams.csv',
  scope: 'All of 2017, every team in the world, rating at the end of the season',
  shape: '[{ better, value, parts: { Auto, Teleop, Climb }, examples }] one row per rung, lowest first',
  read: 'Each rung is a level: “better than 90%” means nine of ten robots are below it. Height is the rating (EPA: points a robot adds per match). The bar shows where robots near that rung get their points.',
  adapt: 'Any one rating per robot works. Change RUNGS for other levels and PARTS for next season’s phases.',
}

const RUNGS = [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99]
const SHOW = 0.9          // the rung the title asks about
const NEAR = 30           // robots averaged for each bar
const PARTS = { Auto: 'auto_epa', Teleop: 'teleop_epa', Climb: 'endgame_epa' }

export function prepare({ season_teams }) {
  const all = season_teams.map((t) => t.epa)
  return RUNGS.map((better) => {
    const value = quantile(all, better), near = sortBy(season_teams, (t) => Math.abs(t.epa - value)).slice(0, NEAR)
    const parts = Object.fromEntries(Object.entries(PARTS).map(([name, column]) => [name, mean(near.map((t) => t[column]))]))
    return { better, value, parts, examples: better >= 0.75 ? near.slice(0, 3).map((t) => `${t.team} ${t.name}`) : [] }
  })
}

export function draw(el, rows) {
  const wide = el.clientWidth >= 560, names = Object.keys(rows[0].parts), color = cat(names)
  const f = frame(el, { height: 470, margin: { top: 22, right: 8, bottom: 20, left: wide ? 104 : 78 } })
  const y = d3.scaleLinear([rows[0].value, rows.at(-1).value], [f.h - 14, 14])
  const ladder = wide ? 120 : 46, barAt = ladder + (wide ? 74 : 50), barTo = wide ? f.w - 190 : f.w
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d3.sum(Object.values(d.parts)))], [0, barTo - barAt])
  const main = (d) => d.better === SHOW

  legend(f, names.map((n) => ({ label: n, color: color(n) })), { title: 'Points come from' })
  f.g.append('g').selectAll('rect').data([0, ladder - 6]).join('rect').attr('x', (d) => d).attr('width', 6).attr('height', f.h).attr('rx', 3).attr('fill', C.muted)

  f.g.append('text').attr('class', 'soft').attr('x', ladder + 9).attr('y', -8).text('Points per match')

  const rung = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.value)})`)
  rung.append('rect').attr('x', 6).attr('y', -4).attr('width', ladder - 12).attr('height', 8).attr('fill', (d) => (main(d) ? C.s4 : C.muted))
  rung.append('text').attr('x', -9).attr('y', 4).attr('text-anchor', 'end').attr('class', (d) => (main(d) ? 'strong' : '')).text((d) => (wide ? 'better than ' : 'above ') + fmt.pct(d.better))
  rung.append('text').attr('x', ladder + 9).attr('y', 5).attr('class', 'strong').style('font-size', (d) => (main(d) ? '17px' : '13px')).text((d) => fmt.int(d.value))
  rung.selectAll('.part').data((d) => {
    let at = 0
    return names.map((n) => { const from = at; at += d.parts[n]; return { name: n, from, to: at } })
  }).join('rect').attr('class', 'part').attr('x', (p) => barAt + x(p.from)).attr('y', -8).attr('width', (p) => x(p.to - p.from) - 2).attr('height', 16).attr('fill', (p) => color(p.name))
  if (wide) rung.append('text').attr('class', 'soft').attr('x', barTo + 14).attr('y', 4).text((d) => (d.examples.length ? `like ${d.examples[0]}` : ''))

  const hit = rung.append('rect').attr('x', 0).attr('y', -14).attr('width', barTo).attr('height', 28).attr('fill', 'transparent')
  tip(hit, (d) => ({
    title: `Better than ${fmt.pct(d.better)} of robots`,
    rows: [['Points per match', fmt.one(d.value)], ...names.map((n) => [n, fmt.one(d.parts[n]), color(n)]), ...d.examples.map((e, i) => [i ? '' : 'Examples', e])],
  }))
}

export function takeaway(rows) {
  const high = rows.find((d) => d.better === SHOW), mid = rows.find((d) => d.better === 0.5)
  const [part, gain] = d3.greatest(Object.keys(high.parts).map((n) => [n, high.parts[n] - mid.parts[n]]), (d) => d[1])
  const total = Math.round(high.value), middle = Math.round(mid.value)
  return `A top ${fmt.pct(1 - SHOW)} robot adds ${total} points a match, a middle robot ${middle}. The biggest part of the gap is ${part.toLowerCase()}: ${fmt.int(gain)} of the ${total - middle} extra points.`
}
