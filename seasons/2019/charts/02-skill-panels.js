import { d3, frame, xAxis, bar, tip, legend, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-02',
  title: 'Which robot is best at which skill?',
  question: 'Are the top robots good at everything, or does each one have its own strong skill?',
  form: 'Small-multiple bars',
  family: 'comparison',
  data: 'scouting_4915_pnw.csv',
  scope: 'Auburn Mountainview district event 2019, 76 qualification matches, the 12 robots with the most points',
  shape: '[{ team, matches, total, skills: { Cargo: 4.0, ... } }] one row per robot, best total first',
  read: 'Every panel lists the same robots in the same order, the best total at the top. Each panel has its own scale, so compare bars inside a panel. The orange bar is the best of these robots at that skill. Opening points are for leaving the start platform in the first 15 seconds. All numbers are averages per match, counted by scouts.',
  adapt: 'List next season’s skills in SKILLS as [name, value for one match]. Four panels fit well.',
}

const EVENT = '2019waamv', SHOW = 12
const HATCH = 2, CARGO = 3, CLIMB = [0, 3, 6, 12], LEAVE = 3   // points; LEAVE counts once per starting level
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const SKILLS = {
  'Hatch panels': (r) => placed(r, 'hatch'),
  'Cargo': (r) => placed(r, 'cargo'),
  'Climb points': (r) => CLIMB[r.climb_level],
  'Opening points': (r) => (r.crossed_line ? LEAVE * r.start_level : 0),
}

export function prepare({ scouting_4915_pnw }) {
  const reports = uniqueBy(scouting_4915_pnw.filter((r) => r.event === EVENT && r.on_schedule), (r) => `${r.match} ${r.team}`, 'last')
  const rows = [...groupBy(reports, 'team')].map(([team, g]) => {
    const skills = Object.fromEntries(Object.entries(SKILLS).map(([name, value]) => [name, mean(g.map(value))]))
    return { team, matches: g.length, total: HATCH * skills['Hatch panels'] + CARGO * skills.Cargo + skills['Climb points'] + skills['Opening points'], skills }
  })
  return top(rows, SHOW, 'total')
}

const isBest = (rows, name) => { const most = d3.max(rows, (d) => d.skills[name]); return (d) => d.skills[name] === most }

export function draw(el, rows) {
  const names = Object.keys(rows[0].skills), cols = el.clientWidth < 560 ? 2 : names.length, lines = Math.ceil(names.length / cols)
  const f = frame(el, { height: lines * (rows.length * 24 + 56) + 16, margin: { top: 24, left: roomFor(rows.map((d) => d.team)), right: 14, bottom: 48 } })
  const gap = 24, wide = (f.w - gap * (cols - 1)) / cols, high = rows.length * 24
  const y = d3.scaleBand(rows.map((d) => d.team), [0, high]).padding(0.3)
  legend(f, [{ label: 'Best at this skill', color: C.s2 }, { label: 'Other robots', color: C.s1 }])

  names.forEach((name, i) => {
    const best = isBest(rows, name), x = d3.scaleLinear([0, d3.max(rows, (d) => d.skills[name])], [0, wide - 24])
    const g = f.g.append('g').attr('transform', `translate(${(i % cols) * (wide + gap)},${Math.floor(i / cols) * (high + 56)})`)
    g.append('text').attr('class', 'strong').attr('y', -9).text(name)
    xAxis({ ...f, w: wide, h: high }, x, { g, ticks: 3, grid: true })
    if (i % cols === 0) g.append('g').selectAll('text').data(rows).join('text').attr('x', -9).attr('y', (d) => y(d.team) + y.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end').text((d) => d.team)
    const marks = g.append('g').selectAll('path').data(rows).join('path')
      .attr('d', (d) => bar(0, y(d.team), Math.max(1, x(d.skills[name])), y.bandwidth())).attr('fill', (d) => (best(d) ? C.s2 : C.s1))
    g.append('g').selectAll('text').data(rows.filter(best)).join('text').attr('class', 'strong')
      .attr('x', (d) => x(d.skills[name]) + 4).attr('y', (d) => y(d.team) + y.bandwidth() / 2 + 4).text((d) => fmt.one(d.skills[name]))
    tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [...names.map((n) => [n, fmt.one(d.skills[n])]), ['Total points', fmt.one(d.total)], ['Matches scouted', d.matches]] }))
  })
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 40).attr('text-anchor', 'end').text('Average per match')
}

export function takeaway(rows) {
  const names = Object.keys(rows[0].skills), lead = rows[0]
  const won = names.filter((n) => isBest(rows, n)(lead)), lost = names.filter((n) => !won.includes(n))
  const start = `${lead.team} has the best total, ${fmt.one(lead.total)} points a match, and leads ${won.length} of the ${names.length} skills.`
  if (!lost.length) return start
  const n = lost[0], other = rows.find(isBest(rows, n))
  return `${start} ${other.team} beats it in ${n.toLowerCase()}, ${fmt.one(other.skills[n])} against ${fmt.one(lead.skills[n])}.`
}
