import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-34',
  title: 'What path leads to a win?',
  question: 'How often do alliances win after a breach, a capture, both or neither?',
  form: 'Sankey diagram',
  family: 'flow',
  data: 'matches.csv',
  scope: 'Newton and Hopper divisions 2016, every qualification match with a winner',
  shape: '[{ breach, capture, result, alliances }] one row per path',
  read: 'Every alliance in every match flows from left to right. A ribbon is as wide as the number of alliances in it. Coloured ribbons are alliances that won in the end, grey ones lost. A breach means at least four of the five defenses were damaged. A capture means the tower was beaten and all three robots were at it. Official results.',
  adapt: 'Change STEPS to any two or three yes/no goals. The last column must stay the result, because it colours the ribbons.',
}

const EVENTS = ['2016new', '2016hop']
const STEPS = [
  { key: 'breach', column: 'rp1', yes: 'Breach', no: 'No breach' },
  { key: 'capture', column: 'rp2', yes: 'Capture', no: 'No capture' },
]

export function prepare({ matches }) {
  const played = matches.filter((m) => EVENTS.includes(m.event) && m.level === 'qm' && m.result !== 'T')
  const path = (m) => [...STEPS.map((s) => (m[s.column] ? s.yes : s.no)), m.result === 'W' ? 'Win' : 'Loss']
  return [...groupBy(played, (m) => path(m).join('|')).values()].map((g) => { const [breach, capture, result] = path(g[0]); return { breach, capture, result, alliances: g.length } })
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, right: 4, bottom: 8, left: 4 } }), total = d3.sum(rows, (d) => d.alliances), small = f.w < 520
  const names = [...STEPS.flatMap((s) => [s.yes, s.no]), 'Win', 'Loss']
  const flow = (a, b) => d3.rollups(rows, (g) => d3.sum(g, (d) => d.alliances), (d) => d[a], (d) => d[b], (d) => d.result).flatMap(([source, m]) => m.flatMap(([target, n]) => n.map(([result, value]) => ({ source, target, result, value }))))
  const order = (d) => names.indexOf(d.name)
  const graph = d3.sankey().nodeId((d) => d.name).nodeWidth(12).nodePadding(34).nodeSort((a, b) => order(a) - order(b))
    .linkSort((a, b) => order(a.source) - order(b.source) || order(a.target) - order(b.target) || d3.descending(a.result, b.result)).extent([[0, 4], [f.w, f.h]])({
      nodes: names.map((name) => ({ name })),
      links: [...flow('breach', 'capture'), ...rows.map((d) => ({ source: d.capture, target: d.result, result: d.result, value: d.alliances }))].filter((l) => l.value),
    })
  const wins = (d) => d3.sum(rows.filter((r) => r.result === 'Win' && Object.values(r).includes(d.name)), (r) => r.alliances)

  legend(f, [{ label: 'Won the match', color: C.s1 }, { label: 'Lost the match', color: C.muted }])
  f.g.append('g').selectAll('text').data([...STEPS.map((s) => `${s.yes}?`), 'Result']).join('text').attr('class', 'soft').style('font-size', '12px')
    .attr('x', (t, i) => (i * f.w) / 2).attr('text-anchor', (t, i) => ['start', 'middle', 'end'][i]).attr('y', -12).text((t) => t)
  const ribbons = f.g.append('g').attr('fill', 'none').selectAll('path').data(graph.links).join('path').attr('d', d3.sankeyLinkHorizontal())
    .attr('stroke', (l) => (l.result === 'Win' ? C.s1 : C.muted)).attr('stroke-opacity', 0.6).attr('stroke-width', (l) => Math.max(1.5, l.width - 1))
  const nodes = f.g.append('g').selectAll('rect').data(graph.nodes).join('rect').attr('x', (d) => d.x0).attr('y', (d) => d.y0).attr('width', 12).attr('height', (d) => Math.max(2, d.y1 - d.y0)).attr('fill', C.ink2)

  const last = (d) => d.x1 > f.w - 1, label = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(graph.nodes).join('g')
    .attr('transform', (d) => `translate(${last(d) ? d.x0 - 8 : d.x1 + 8},${(d.y0 + d.y1) / 2})`).attr('text-anchor', (d) => (last(d) ? 'end' : 'start'))
  label.append('text').attr('class', 'strong halo').attr('y', -2).style('font-size', small ? '12px' : '14px').text((d) => d.name)
  label.append('text').attr('class', 'halo').attr('y', 13).text((d) => (last(d) ? `${fmt.int(d.value)} alliances` : small ? `${fmt.pct(wins(d) / d.value)} won` : `${fmt.int(d.value)} alliances, ${fmt.pct(wins(d) / d.value)} won`))

  tip(ribbons, (l) => ({ title: `${l.source.name}, then ${l.target.name.toLowerCase()}`, rows: [['Alliances', l.value], ['Share of all', fmt.pct1(l.value / total)], ['Final result', l.result === 'Win' ? 'Won' : 'Lost']] }))
  tip(nodes, (d) => ({ title: d.name, rows: [['Alliances', d.value], ['Won', `${wins(d)} (${fmt.pct(wins(d) / d.value)})`]] }))
}

export function takeaway(rows) {
  const rate = (test) => { const g = rows.filter(test), n = d3.sum(g, (d) => d.alliances), won = d3.sum(g.filter((d) => d.result === 'Win'), (d) => d.alliances); return { n, won, rate: won / n } }
  const both = rate((d) => d.breach === 'Breach' && d.capture === 'Capture'), one = rate((d) => d.breach === 'Breach' && d.capture !== 'Capture'), none = rate((d) => d.breach !== 'Breach' && d.capture !== 'Capture')
  return `A breach alone is not enough: only ${fmt.pct(one.rate)} of those ${one.n} alliances won. With a capture as well the share rises to ${fmt.pct(both.rate)}, and with neither only ${none.won} of ${none.n} won.`
}
