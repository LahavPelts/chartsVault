import { d3, frame, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2019-22',
  title: 'Did each event help or hurt?',
  question: 'At which events did one team’s rating rise, and at which did it fall back?',
  form: 'Candlestick chart',
  family: 'time',
  data: ['epa_history.csv', 'events.csv'],
  scope: 'Team 2046 in 2019, all 6 of its events, 93 matches',
  shape: '[{ team, event, week, matches, start, end, high, low }] one row per event, in the order played',
  read: 'Each candle is one event. The thick part runs from the rating before the event to the rating after it: filled means it went up, hollow means it went down. The thin line reaches the highest and lowest rating on the way. The rating is EPA, the points a robot is expected to add per match. It falls when the alliance scores less than expected, so a drop against strong opponents is normal. The first candle starts after the team’s first match.',
  adapt: 'Change TEAM. Works for any number that moves during an event, such as a rolling average of your own scouting.',
}

const TEAM = 2046
const short = (name) => name.replace(/^(PNW|FIM|NE|ONT|ISR|FMA|FNC|CHS|FIT|IN|PCH) District | (Event|Field|Division|Regional).*$|FIRST /g, '').replace(/.*District Championship.*/, 'District Championship').replace(/ \(.*/, '')

export function prepare({ epa_history, events }) {
  const name = new Map(events.map((e) => [e.event, e.name])), mine = epa_history.filter((r) => r.team === TEAM)
  let before = mine[0].epa
  return [...groupBy(mine, 'event')].map(([event, g]) => {
    const start = before, path = [start, ...g.map((r) => r.epa)]
    before = path.at(-1)
    return { team: TEAM, event: short(name.get(event) ?? event), week: g[0].week, matches: g.length, start, end: before, high: d3.max(path), low: d3.min(path) }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 28, left: 40, right: 8, bottom: el.clientWidth < 500 ? 28 : 62 } })
  const x = d3.scaleBand(d3.range(rows.length), [0, f.w]).padding(0.3), y = d3.scaleLinear([d3.min(rows, (d) => d.low), d3.max(rows, (d) => d.high)], [f.h, 18]).nice(), mid = (i) => x(i) + x.bandwidth() / 2, wide = Math.min(46, x.bandwidth())
  legend(f, [{ label: 'Rating went up', color: C.s1 }, { label: 'Rating went down (hollow)', color: C.s2, shape: 'ring' }])
  yAxis(f, y, { label: 'Points added per match (EPA), axis does not start at 0' })
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)

  // a dotted step joins each event's end to the next one's start, which is the same number
  f.g.append('g').attr('stroke', C.ink2).attr('stroke-dasharray', '1 3').selectAll('line').data(rows.slice(1)).join('line').attr('x1', (d, i) => mid(i) + wide / 2).attr('x2', (d, i) => mid(i + 1) - wide / 2).attr('y1', (d) => y(d.start)).attr('y2', (d) => y(d.start))
  const candle = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${mid(i)},0)`), up = (d) => d.end >= d.start, color = (d) => (up(d) ? C.s1 : C.s2)
  candle.append('rect').attr('x', -x.step() / 2).attr('width', x.step()).attr('height', f.h).attr('fill', 'transparent')
  candle.append('line').attr('y1', (d) => y(d.high)).attr('y2', (d) => y(d.low)).attr('stroke', color).attr('stroke-width', 2)
  candle.append('rect').attr('x', -wide / 2).attr('width', wide).attr('y', (d) => y(Math.max(d.start, d.end))).attr('height', (d) => Math.max(2, Math.abs(y(d.start) - y(d.end)))).attr('rx', 2)
    .attr('fill', (d) => (up(d) ? C.s1 : C.surface)).attr('stroke', color).attr('stroke-width', 2)
  candle.append('text').attr('class', 'strong halo').attr('y', (d) => y(d.high) - 8).attr('text-anchor', 'middle').style('font-size', '13px').text((d) => fmt.signed(d.end - d.start))
  candle.append('text').attr('class', 'soft').attr('y', f.h + 18).attr('text-anchor', 'middle').text((d) => (f.w < 450 ? `Wk ${d.week}` : `Week ${d.week}`))
  if (f.w >= 450) candle.append('text').attr('text-anchor', 'middle').selectAll('tspan').data((d) => { const w = d.event.split(' '), cut = Math.ceil(w.length / 2); return [w.slice(0, cut), w.slice(cut)].map((p) => p.join(' ')).filter(Boolean) })
    .join('tspan').attr('x', 0).attr('y', (t, i) => f.h + 34 + 14 * i).text((t) => t)
  tip(candle, (d) => ({ title: `${d.event}, week ${d.week}`, rows: [['Before', fmt.one(d.start)], ['After', fmt.one(d.end)], ['Highest', fmt.one(d.high)], ['Lowest', fmt.one(d.low)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const move = (d) => d.end - d.start, best = d3.greatest(rows, move), others = d3.sum(rows, move) - move(best), down = rows.filter((d) => move(d) < 0).length
  return `${rows[0].team} gained ${fmt.one(move(best))} points at ${best.event} in week ${best.week}. Its other ${rows.length - 1} events together changed the rating by ${fmt.signed(others)}: it fell at ${down} of them and rose at ${rows.length - 1 - down}.`
}
