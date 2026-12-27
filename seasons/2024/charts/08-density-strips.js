import { d3, frame, xAxis, rampLegend, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { kde, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2024-08',
  title: 'What is a normal score at each level?',
  question: 'How much higher do alliances score at a championship than at a local event?',
  form: 'Density strips',
  family: 'distribution',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'Every match of 2024 worldwide, official scores',
  shape: '[{ level, scores, mid, low, high, density: [{ score, share }] }] one row per level of play',
  read: 'Each strip is one level of play, from local events at the top to the world finals (Einstein) at the bottom. The stronger the colour, the more alliances finished with that score. The upright mark is the median: half scored less, half scored more. Einstein has only 30 scores, so its strip is a rough picture.',
  adapt: 'Change LEVELS to group events in another way, for example by week or by country.',
}

const LEVELS = [['district', 'District events'], ['regional', 'Regionals'], ['district_cmp', 'District championships'], ['champs_div', 'World championship divisions'], ['einstein', 'Einstein, the world finals']]
const STEP = 2

export function prepare({ season_matches, events }) {
  const type = new Map(events.map((e) => [e.event, e.type])), groups = groupBy(season_matches, (m) => type.get(m.event))
  const all = LEVELS.map(([key, level]) => ({ level, list: groups.get(key).flatMap((m) => [m.red, m.blue]).filter((s) => s > 0) }))   // 0 is a disqualification
  const most = Math.max(...all.map((d) => quantile(d.list, 0.999)))
  return all.map(({ level, list }) => {
    const at = kde(list)
    return {
      level, scores: list.length, mid: quantile(list, 0.5), low: quantile(list, 0.1), high: quantile(list, 0.9),
      density: d3.range(0, most, STEP).map((score) => ({ score, share: at(score + STEP / 2) * 10 })),   // share of alliances per 10 points
    }
  })
}

export function draw(el, rows) {
  const row = 72, strip = 32, f = frame(el, { height: rows.length * row + 56, margin: { top: 4, left: 14, right: 14 } })
  const x = d3.scaleLinear([0, d3.max(rows[0].density, (p) => p.score) + STEP], [0, f.w])
  const color = seq([0, d3.max(rows, (d) => d3.max(d.density, (p) => p.share))])

  rampLegend(f, color, { label: f.w < 500 ? 'Alliances per 10 points' : 'Alliances per 10 points of score', format: fmt.pct })
  xAxis(f, x, { label: 'Alliance score' })
  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * row + 18})`)
  g.append('g').attr('shape-rendering', 'crispEdges').selectAll('rect').data((d) => d.density).join('rect')
    .attr('x', (p) => x(p.score)).attr('width', x(STEP) + 0.5).attr('height', strip).attr('fill', (p) => color(p.share))
  g.append('text').attr('class', 'strong').attr('y', -6).text((d) => d.level)
  g.append('line').attr('x1', (d) => x(d.mid)).attr('x2', (d) => x(d.mid)).attr('y1', -4).attr('y2', strip + 4).attr('stroke', C.surface).attr('stroke-width', 6)
  g.append('line').attr('x1', (d) => x(d.mid)).attr('x2', (d) => x(d.mid)).attr('y1', -4).attr('y2', strip + 4).attr('stroke', C.ink).attr('stroke-width', 2.5)
  g.append('text').attr('class', 'strong').attr('x', (d) => x(d.mid)).attr('y', strip + 16).attr('text-anchor', 'middle').text((d) => fmt.int(d.mid))
  const hits = g.append('rect').attr('width', f.w).attr('height', strip).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: d.level, rows: [['Median', fmt.int(d.mid)], ['Middle 80% of scores', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Alliance scores', fmt.int(d.scores)]] }))
}

export function takeaway(rows) {
  const local = rows[0], divisions = rows.at(-2), finals = rows.at(-1)
  return `Half of the alliances at ${local.level.toLowerCase()} scored ${fmt.int(local.mid)} or less. In the championship divisions the middle was ${fmt.int(divisions.mid)}, and on Einstein ${fmt.int(finals.mid)}: ${fmt.one(finals.mid / local.mid)} times as much.${local.high < divisions.mid ? ` A score of ${fmt.int(local.high)} beats 9 of 10 alliances at a local event, but not even half of them in the divisions.` : ''}`
}
