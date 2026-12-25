import { d3, frame, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-21',
  title: 'Does every district improve the same way?',
  question: 'How much do scores rise from week to week in each district, and which districts score most overall?',
  form: 'Cycle plot',
  family: 'time',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All 2019 district events, qualification matches, district championships left out',
  shape: '[{ district, week, score, matches, average }] one row per district and week; average is the whole district',
  read: 'Every small panel is a district, a region where teams play several local events. Inside it, the line shows the average alliance score week by week, from week 1 on the left to week 6 on the right (the small numbers below). The dashed line is the district’s average over all its matches; panels go from lowest to highest average. Weeks without an event have no dot. District championships are left out because only the best teams play there.',
  adapt: 'Any repeated cycle works: matches inside events, weeks inside seasons. Change district and week in prepare().',
}

const NAMES = { chs: 'Chesapeake', fim: 'Michigan', fin: 'Indiana', fit: 'Texas', fma: 'Mid-Atlantic', fnc: 'North Carolina', isr: 'Israel', ne: 'New England', ont: 'Ontario', pch: 'Georgia', pnw: 'Pacific NW' }

export function prepare({ season_matches, events }) {
  const info = new Map(events.filter((e) => e.type === 'district').map((e) => [e.event, e]))
  const played = season_matches.filter((r) => r.level === 'qm' && info.has(r.event)).map((r) => ({ ...r, district: info.get(r.event).district }))
  const score = (g) => mean(g.flatMap((r) => [r.red, r.blue]))
  return sortBy([...groupBy(played, 'district')].flatMap(([district, g]) => sortBy([...groupBy(g, 'week')].map(([week, m]) => (
    { district: NAMES[district] ?? district, week, score: score(m), matches: m.length, average: score(g) })), 'week')), 'average')
}

const change = (d) => d.weeks.at(-1).score - d.weeks[0].score
const byDistrict = (rows) => [...groupBy(rows, 'district')].map(([name, weeks]) => ({ name, weeks, average: weeks[0].average }))

export function draw(el, rows) {
  const districts = byDistrict(rows), lines = Math.ceil(districts.length / (el.clientWidth < 500 ? 4 : districts.length)), per = Math.ceil(districts.length / lines), gap = 8, foot = 50, tall = lines > 1 ? 130 : 330
  const f = frame(el, { height: 30 + lines * (tall + foot), margin: { top: 24, left: 30, right: 4, bottom: 6 } }), w = (f.w - gap * (per - 1)) / per
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [6, w - 6]), y = d3.scaleLinear(d3.extent(rows, (d) => d.score), [tall - 6, 6]).nice(), best = d3.greatest(districts, change)
  legend(f, [{ label: 'Average score in each week', color: C.s1, shape: 'line' }, { label: 'Biggest rise', color: C.s2, shape: 'line' }, { label: 'District average', color: C.ink2, shape: 'dash' }])

  const cell = f.g.append('g').selectAll('g').data(districts).join('g').attr('transform', (d, i) => `translate(${(i % per) * (w + gap)},${Math.floor(i / per) * (tall + foot)})`), color = (d) => (d === best ? C.s2 : C.s1)
  cell.append('rect').attr('width', w).attr('height', tall).attr('fill', C.faint).attr('rx', 2)
  for (let i = 0; i < lines; i++) yAxis({ ...f, g: f.g.append('g').attr('transform', `translate(0,${i * (tall + foot)})`), h: tall, w: f.w }, y, { ticks: 5, grid: false, label: i ? '' : 'Points per alliance' })
  cell.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x2', w).attr('y1', y).attr('y2', y).attr('stroke', C.surface)
  cell.append('line').attr('class', 'ref').attr('x2', w).attr('y1', (d) => y(d.average)).attr('y2', (d) => y(d.average))
  cell.append('path').attr('d', (d) => d3.line((p) => x(p.week), (p) => y(p.score))(d.weeks)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2)
  const dots = cell.append('g').attr('fill', color).selectAll('circle').data((d) => d.weeks).join('circle').attr('cx', (p) => x(p.week)).attr('cy', (p) => y(p.score)).attr('r', 4).attr('stroke', C.surface).attr('stroke-width', 1)
  cell.append('g').selectAll('text').data(x.domain()).join('text').attr('class', 'soft').attr('x', x).attr('y', tall + 13).attr('text-anchor', 'middle').text((week) => week)
  cell.append('text').attr('class', 'strong').attr('text-anchor', 'middle').selectAll('tspan').data((d) => d.name.match(/[^ -]+-?/g)).join('tspan').attr('x', w / 2).attr('y', (t, i) => tall + 30 + 13 * i).text((t) => t)
  tip(dots, (p) => ({ title: `${p.district}, week ${p.week}`, rows: [['Average score', fmt.one(p.score)], ['District average', fmt.one(p.average)], ['Matches', p.matches]] }))
}

export function takeaway(rows) {
  const d = byDistrict(rows), up = d.filter((q) => change(q) > 0).length, best = d3.greatest(d, change), [low, high] = d3.extent(d, change), back = d.filter((q) => q.weeks.at(-1).score < d3.max(q.weeks, (w) => w.score)).length
  return `${up === d.length ? `All ${d.length}` : `${up} of ${d.length}`} districts scored more in their last week than in their first. The change goes from ${fmt.signed(low, 0)} to ${fmt.signed(high, 0)} points, the most in ${best.name}. The rise is not steady: in ${back} of them the last week was not the best one.`
}
