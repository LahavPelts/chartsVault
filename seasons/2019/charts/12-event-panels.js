import { d3, frame, xAxis, bar, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-12',
  title: 'Does every event look the same?',
  question: 'How many game pieces does a robot place in a match, and does that change from event to event?',
  form: 'Small-multiple histograms',
  family: 'distribution',
  data: ['scouting_4611_ohcl.csv', 'scouting_4915_pnw.csv', 'scouting_6135_ontario.csv'],
  scope: 'Five events of 2019 scouted by three teams, 1,785 robot-matches',
  shape: '[{ event, matches, average, none, shares: [0.09, 0.18, ...] }] one row per event, shares[n] is the part of robots that placed n pieces',
  read: 'Each panel is one event. A bar shows how often a robot placed that many hatch panels and cargo in a match. The grey shape behind is all five events together, so look for the bars that stick out of it. The last panel shows the grey shape alone. Three different scouting teams did the counting, so small differences mean little.',
  adapt: 'Name your events in EVENTS. Any count per robot and match works: cycles, coral, notes.',
}

const EVENTS = { '2019waamv': 'Auburn Mountainview', '2019onha3': 'Ontario off-season', '2019wasno': 'Glacier Peak', '2019ohcl': 'Buckeye Regional', '2019oncmp1': 'Ontario championship' }
const pieces = (r) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k)), (k) => r[k])

export function prepare({ scouting_4611_ohcl, scouting_4915_pnw, scouting_6135_ontario }) {
  const all = [...scouting_4611_ohcl.filter((r) => r.showed_up), ...scouting_4915_pnw.filter((r) => r.on_schedule), ...scouting_6135_ontario]
  const reports = uniqueBy(all, (r) => `${r.event} ${r.match} ${r.team}`, 'last'), most = d3.max(reports, pieces)
  const share = (g, n) => g.filter((r) => pieces(r) === n).length / g.length
  const row = (event, g) => ({ event, matches: g.length, average: mean(g.map(pieces)), none: share(g, 0), shares: d3.range(most + 1).map((n) => share(g, n)) })
  const by = groupBy(reports, 'event')
  return [...Object.entries(EVENTS).map(([key, name]) => row(name, by.get(key))), row('All five events', reports)]
}

export function draw(el, rows) {
  const all = rows.at(-1), cols = el.clientWidth < 500 ? 2 : 3, lines = Math.ceil(rows.length / cols), high = cols === 2 ? 110 : 150, below = 62
  const f = frame(el, { height: 30 + lines * (high + below), margin: { top: 30, left: 34, right: 8, bottom: 32 } })
  const gap = 26, wide = (f.w - gap * (cols - 1)) / cols, bins = d3.range(all.shares.length)
  const x = d3.scaleBand(bins, [0, wide]).padding(0.12), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.shares))], [high, 0]).nice()
  legend(f, [{ label: 'This event', color: C.s1 }, { label: 'All five events together', color: C.muted }])

  rows.forEach((d, i) => {
    const g = f.g.append('g').attr('transform', `translate(${(i % cols) * (wide + gap)},${Math.floor(i / cols) * (high + below)})`), whole = d === all
    g.append('text').attr('class', 'strong').attr('y', -14).text(d.event)
    g.append('g').selectAll('line').data([0.1, 0.2, 0.3]).join('line').attr('x2', wide).attr('y1', y).attr('y2', y).attr('stroke', C.grid)
    if (i % cols === 0) g.append('g').selectAll('text').data([0.1, 0.2, 0.3]).join('text').attr('class', 'soft').attr('x', -7).attr('y', (p) => y(p) + 4)
      .attr('text-anchor', 'end').text(fmt.pct)
    xAxis({ ...f, w: wide, h: high }, x, { g, values: bins.filter((n) => n % 4 === 0) }).classed('names', false)
    g.append('path').attr('fill', C.muted).attr('fill-opacity', whole ? 1 : 0.55)
      .attr('d', d3.area((n) => n * x.step(), high, (n) => y(all.shares[n] ?? 0)).curve(d3.curveStepAfter)([...bins, bins.length]))
    if (!whole) g.append('g').selectAll('path').data(bins).join('path').attr('d', (n) => bar(x(n), y(d.shares[n]), x.bandwidth(), high - y(d.shares[n]), 'up', 2))
      .attr('fill', C.s1).attr('fill-opacity', 0.85)
    g.append('text').attr('class', 'soft halo').attr('x', wide).attr('y', 10).attr('text-anchor', 'end').text(`average ${fmt.one(d.average)}`)
    const hit = g.append('g').selectAll('rect').data(bins).join('rect').attr('x', (n) => x(n)).attr('width', x.bandwidth()).attr('height', high).attr('fill', 'transparent')
    tip(hit, (n) => ({ title: `${d.event}: ${n} piece${n === 1 ? '' : 's'}`,
      rows: [['Share of robots', fmt.pct(d.shares[n]), whole ? C.muted : C.s1], ...(whole ? [] : [['All five events', fmt.pct(all.shares[n]), C.muted]]),
        ['Robot-matches', d.matches]] }), { focus: false })
  })
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 28).attr('text-anchor', 'end').text('Game pieces placed by one robot in one match')
}

export function takeaway(rows) {
  const events = rows.slice(0, -1), low = d3.greatest(events, (d) => d.none), high = d3.greatest(events, (d) => d.average)
  return `At ${low.event} ${fmt.pct(low.none)} of robots placed nothing in a match, at ${high.event} only ${fmt.pct(high.none)}. The average robot at ${high.event} placed ${fmt.one(high.average)} pieces, at ${low.event} ${fmt.one(low.average)}.`
}
