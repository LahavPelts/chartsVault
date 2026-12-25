import { d3, frame, xAxis, legend, bar, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { dropMissing, sortBy, summarise } from '../../../lib/data.js'

export const meta = {
  id: '2016-09',
  title: 'How do robots finish the match?',
  question: 'How many robots climb the tower at the end, and does it change during the season?',
  form: '100% stacked bars',
  family: 'composition',
  data: ['scouting_citrus1678.csv', 'events.csv'],
  scope: 'Four events in 2016, 2,235 scouted robots at the end of a match',
  shape: '[{ event, start, robots, scaled, challenged, neither }] one row per event, in date order',
  read: 'Every bar is 100% of the robots at one event, counted once per match by people watching. Scaled means it hung from the tower (15 points). Challenged means it stood on the ramp of the tower (5 points). The first event is on top. Only the best teams reach the Championship, which explains part of the change.',
  adapt: 'Put next season’s endgame results in PARTS. Order them from best to worst, so the bars can be compared from both ends.',
}

const EVENTS = { '2016cama': 'Central Valley', '2016cada': 'Sacramento', '2016casj': 'Silicon Valley', '2016hop': 'Championship (Hopper)' }
const PARTS = {
  scaled: { label: 'Scaled', color: C.s1, test: (r) => r.scale === 1 },
  challenged: { label: 'Challenged', color: C.s4, test: (r) => r.challenge === 1 && r.scale !== 1 },
  neither: { label: 'Neither', color: C.muted, test: (r) => r.challenge !== 1 && r.scale !== 1 },
}

export function prepare({ scouting_citrus1678, events }) {
  const start = new Map(events.map((e) => [e.event, e.start]))
  const seen = dropMissing(scouting_citrus1678.filter((r) => EVENTS[r.event]), ['scale', 'challenge'])
  const count = Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, (g) => g.filter(p.test).length]))
  return sortBy(summarise(seen, 'event', { start: (g) => start.get(g[0].event), robots: (g) => g.length, ...count }), 'start').map((d) => ({ ...d, event: EVENTS[d.event] }))
}

export function draw(el, rows) {
  const f = frame(el, { height: rows.length * 62 + 44, margin: { top: 0, left: 10, right: 16 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), top = (i) => i * 62 + 22, thick = 28, day = d3.timeFormat('%B %-d')

  legend(f, Object.values(PARTS).map((p) => ({ label: p.label, color: p.color })))
  xAxis(f, x, { label: 'Share of robots', format: fmt.pct, ticks: 5 })
  const parts = rows.flatMap((d, i) => {
    let from = 0
    return Object.keys(PARTS).map((key) => { const share = d[key] / d.robots, p = { ...d, key, i, share, from }; from += share; return p })
  })
  const marks = f.g.append('g').selectAll('path').data(parts).join('path')
    .attr('d', (d) => bar(x(d.from), top(d.i), Math.max(1, x(d.share) - 2), thick, 'right', d.key === 'neither' ? 3 : 0)).attr('fill', (d) => PARTS[d.key].color)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(parts.filter((d) => d.key !== 'scaled')).join('text').attr('class', 'strong')
    .attr('x', (d) => x(d.from) + 8).attr('y', (d) => top(d.i) + thick / 2 + 4)
    .style('font-size', '12px').style('fill', (d) => inkOn(PARTS[d.key].color)).text((d) => fmt.pct(d.share))
  const names = f.g.append('g').selectAll('text').data(rows).join('text').attr('y', (d, i) => top(i) - 7)
  names.append('tspan').attr('class', 'strong').style('font-weight', 650).text((d) => d.event)
  names.append('tspan').attr('dx', 8).style('fill', C.ink2).text((d) => day(new Date(d.start + 'T12:00')))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong')
    .attr('x', f.w - 2).attr('y', (d, i) => top(i) - 7).attr('text-anchor', 'end').text((d) => `${fmt.pct(d.scaled / d.robots)} scaled`)
  tip(marks, (d) => ({
    title: d.event,
    rows: [...Object.entries(PARTS).map(([k, p]) => [p.label, `${fmt.pct1(d[k] / d.robots)} (${d[k]})`, p.color]), ['Robots seen', fmt.int(d.robots)]],
  }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), climb = (d) => d.scaled / d.robots
  return `Scaling grew from ${fmt.pct(climb(first))} of robots at ${first.event} to ${fmt.pct(climb(last))} at the ${last.event}. Even there, ${fmt.pct(last.challenged / last.robots)} only challenged, so a robot that can scale was still rare.`
}
