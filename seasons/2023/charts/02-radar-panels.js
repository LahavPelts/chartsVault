import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, uniqueBy } from '../../../lib/data.js'
import { mean, median, percentRanks } from '../../../lib/stats.js'

export const meta = {
  id: '2023-02',
  title: 'What shape are the eight captains?',
  question: 'Are the captains good at everything, or does each one have its own strong side?',
  form: 'Small-multiple radars',
  family: 'comparison',
  data: ['scouting_phoenix5654.csv', 'teams.csv'],
  scope: 'Israel district championship 2023, 8 alliance captains compared with all 45 robots',
  shape: '[{ team, seed, skills: { Top: { value, rank, middle }, ... } }] one row per captain, alliance 1 first; rank is the percentile, middle the median robot',
  read: 'Each small picture is one captain and each corner is one skill. The farther out the point, the more robots of the event it beats; the outer ring is the best robot at that skill. The grey shape is the middle robot: half of the 45 robots are better, half are worse. Top, Middle and Low are pieces per match on each row of the grid. Balance means the robot finished level on the charge station. Numbers were collected by scouts.',
  adapt: 'List five to seven skills in SKILLS and keep related skills next to each other. Change the filter in prepare() to show your own shortlist instead of the captains.',
}

const EVENT = '2023iscmp'
const SKILLS = {
  'Top': (r) => r.tele_high_cones + r.tele_high_cubes,
  'Middle': (r) => r.tele_mid_cones + r.tele_mid_cubes,
  'Low': (r) => r.tele_low_cones + r.tele_low_cubes,
  'End balance': (r) => +(r.endgame === 'engaged'),
  'Auto balance': (r) => +(r.auto_charge === 'engaged'),
  'Auto pieces': (r) => r.auto_pieces,
}
const NAMES = Object.keys(SKILLS)
const report = (r) => `${r.match} ${r.team}`   // some robots were scouted twice in one match, the last report counts

export function prepare({ scouting_phoenix5654, teams }) {
  const played = uniqueBy(scouting_phoenix5654.filter((r) => r.event === EVENT && r.team_matches_schedule !== 0 && r.role !== 'no_show'), report, 'last')
  const robots = [...groupBy(played, 'team')].map(([team, g]) => ({ team, skills: Object.fromEntries(NAMES.map((n) => [n, { value: mean(g.map(SKILLS[n])) }])) }))
  for (const n of NAMES) {
    const all = robots.map((d) => d.skills[n].value), middle = median(all)
    percentRanks(all).forEach((rank, i) => Object.assign(robots[i].skills[n], { rank, middle }))
  }
  const captains = new Map(teams.filter((t) => t.event === EVENT && t.captain === 1).map((t) => [t.team, t.alliance]))
  return sortBy(robots.filter((d) => captains.has(d.team)).map((d) => ({ team: d.team, seed: captains.get(d.team), skills: d.skills })), 'seed')
}

const show = (name, value) => (/balance/.test(name) ? `${fmt.pct(value)} of matches` : `${fmt.one(value)} a match`)

export function draw(el, rows) {
  const columns = el.clientWidth < 560 ? 2 : 4, tall = 188, lines = Math.ceil(rows.length / columns)
  const f = frame(el, { height: lines * tall, margin: { top: 0, bottom: 0, left: 0, right: 0 } }), wide = f.w / columns, size = Math.min(60, wide / 2 - 37)
  const at = (i, share) => { const a = (i / NAMES.length) * 2 * Math.PI; return [Math.sin(a) * share * size, -Math.cos(a) * share * size] }
  const shape = (value) => d3.line()(NAMES.map((n, i) => at(i, value(n)))) + 'Z'
  legend(f, [{ label: 'Captain', color: C.s1 }, { label: 'Middle robot of the event', color: C.muted }, { label: 'Best robot at each skill', color: C.axis, shape: 'line' }])

  const cell = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % columns + 0.5) * wide},${Math.floor(i / columns) * tall + 104})`)
  cell.append('path').attr('d', shape(() => 1)).attr('fill', 'none').attr('stroke', C.axis)
  cell.append('path').attr('d', shape(() => 0.5)).attr('fill', C.muted).attr('fill-opacity', 0.45)
  cell.append('path').attr('d', NAMES.map((n, i) => `M0,0L${at(i, 1)}`).join('')).attr('stroke', C.grid)
  cell.append('path').attr('d', (d) => shape((n) => d.skills[n].rank)).attr('fill', C.s1).attr('fill-opacity', 0.28).attr('stroke', C.s1).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  const title = cell.append('text').attr('text-anchor', 'middle').attr('y', -78)
  title.append('tspan').style('font-weight', 650).style('font-size', '14px').text((d) => d.team)
  title.append('tspan').attr('dx', 6).style('fill', C.ink2).text((d) => `alliance ${d.seed}`)

  const corner = cell.append('g').selectAll('text').data(NAMES).join('text').attr('class', 'soft').style('font-size', '11px')
    .attr('text-anchor', (n, i) => (i % 3 === 0 ? 'middle' : i < 3 ? 'start' : 'end'))
    .attr('transform', (n, i) => { const [x, y] = at(i, 1); return `translate(${x + Math.sign(Math.round(x)) * 5},${y + (i === 0 ? -5 : i === 3 ? 13 : 3)})` })
  corner.each(function (n, i) {   // side labels go on two lines, so neighbours never touch
    const words = i > 3 ? n.split(' ') : [n]
    d3.select(this).selectAll('tspan').data(words).join('tspan').attr('x', 0).attr('y', (w, k) => (k - (words.length - 1) / 2) * 11).text((w) => w)
  })
  const dots = cell.append('g').selectAll('circle').data((d) => NAMES.map((name, i) => ({ d, name, i, ...d.skills[name] }))).join('circle')
    .attr('cx', (p) => at(p.i, p.rank)[0]).attr('cy', (p) => at(p.i, p.rank)[1]).attr('r', 4).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(dots, (p) => ({ title: `${p.d.team}: ${p.name.toLowerCase()}`, rows: [['This robot', show(p.name, p.value)], ['Middle robot', show(p.name, p.middle)], ['Robots it beats', `${fmt.pct(p.rank)}, ties count half`]] }))
}

export function takeaway(rows) {
  const above = (n) => rows.filter((d) => d.skills[n].value > d.skills[n].middle).length
  const best = d3.greatest(NAMES, above), rare = d3.least(NAMES, above)
  const named = { Top: 'pieces on the top row', Middle: 'pieces on the middle row', Low: 'pieces on the low row', 'End balance': 'balancing at the end', 'Auto balance': 'balancing in auto', 'Auto pieces': 'pieces in auto' }
  return `The captains share one strong side: ${above(best)} of ${rows.length} beat the middle robot in ${named[best]}. Only ${above(rare)} of ${rows.length} ${above(rare) === 1 ? 'does' : 'do'} so in ${named[rare]}, so a partner who is good at that fills the gap.`
}
