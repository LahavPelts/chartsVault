import { d3, frame, xAxis, yAxis, rampLegend, crosshair, seq, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2022-22',
  title: 'When did the climbing bonus become normal?',
  question: 'How did scores grow over the season, and how many alliances climbed well enough for the bonus?',
  form: 'Gradient line',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'The whole world in 2022, every qualification match of weeks 1 to 8',
  shape: '[{ week, score, bonus, alliances }] one row per week',
  read: 'The height of the line is the middle score (median) of all alliances that week. The colour of the line, and the percentage above each dot, is the share of alliances with at least 16 hangar points, '
    + 'which earned one extra ranking point. Week 8 is the championship, so only teams that qualified play there. Official results.',
  adapt: 'Use it when one number grows while a second one changes with it. Change GOAL to next season’s bonus limit.',
}

const GOAL = 16   // hangar points an alliance needs for the bonus
const CHAMPIONSHIP = 8

export function prepare({ season_matches }) {
  const alliances = season_matches.filter((m) => m.level === 'qm').flatMap((m) => ['red', 'blue'].map((a) => ({ week: m.week, score: m[a], climb: m[a + '_endgame'] })))
  const played = alliances.filter((a) => a.score > 0 && a.climb !== null)   // a score of 0 is a no-show or a disqualification
  return summarise(played, 'week', { score: (g) => median(g.map((a) => a.score)), bonus: (g) => g.filter((a) => a.climb >= GOAL).length / g.length, alliances: (g) => g.length })
    .sort((a, b) => a.week - b.week)
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 28, right: 30 } }), narrow = f.w < 500
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [narrow ? 12 : 24, f.w - 6]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.score) * 1.12], [f.h, 0])
  const color = seq([0, 1]), thick = narrow ? 8 : 11

  rampLegend(f, color, { label: 'Alliances with the climbing bonus', format: fmt.pct })
  xAxis(f, x, { label: 'Competition week', values: rows.map((d) => d.week), format: (w) => (w === CHAMPIONSHIP ? (narrow ? 'Champs' : 'Championship') : w) })
  yAxis(f, y, { label: 'Middle score of an alliance' })
  const ramp = f.defs.append('linearGradient').attr('id', 'bonus-by-week').attr('gradientUnits', 'userSpaceOnUse').attr('x1', x.range()[0]).attr('x2', x.range()[1])
  ramp.selectAll('stop').data(rows).join('stop').attr('offset', (d) => (d.week - rows[0].week) / (rows.at(-1).week - rows[0].week)).style('stop-color', (d) => color(d.bonus))
  f.g.append('path').attr('d', d3.line((d) => x(d.week), (d) => y(d.score)).curve(d3.curveMonotoneX)(rows))
    .attr('fill', 'none').attr('stroke', 'url(#bonus-by-week)').attr('stroke-width', thick).attr('stroke-linecap', 'round')
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.week)).attr('cy', (d) => y(d.score)).attr('r', 4).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 2)
  const ends = narrow ? [rows[0]] : [rows[0], rows.at(-1)]
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'halo strong').attr('text-anchor', 'middle').attr('x', (d) => x(d.week)).attr('y', (d) => y(d.score) - 15)
    .style('font-size', narrow ? '11px' : '13px').text((d) => fmt.pct(d.bonus))
  f.g.append('g').selectAll('text').data(ends).join('text').attr('class', 'halo').attr('text-anchor', (d, i) => (i ? 'end' : 'start'))
    .attr('x', (d, i) => x(d.week) + (i ? 6 : -6)).attr('y', (d, i) => y(d.score) + (i ? 42 : 26)).text((d) => `${fmt.auto(d.score)} points`)
  crosshair(f, { xs: rows.map((d) => d.week), x, dots: (w, i) => [{ y: y(rows[i].score), color: color(rows[i].bonus) }] }, (w, i) => ({
    title: w === CHAMPIONSHIP ? 'Championship' : `Week ${w}`,
    rows: [['Middle score', fmt.auto(rows[i].score)], ['With the bonus', fmt.pct(rows[i].bonus), color(rows[i].bonus)], ['Alliances', fmt.int(rows[i].alliances)]],
  }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), normal = rows.find((d) => d.bonus > 0.5), when = (w) => (w === CHAMPIONSHIP ? 'the championship' : `week ${w}`)
  const half = normal ? `${when(normal.week).replace(/^./, (c) => c.toUpperCase())} was the first time more than half of the alliances earned the climbing bonus` : 'In no week did more than half of the alliances earn the climbing bonus'
  return `${half}. It went from ${fmt.pct(first.bonus)} in ${when(first.week)} to ${fmt.pct(last.bonus)} at ${when(last.week)}, while the middle score rose from ${fmt.auto(first.score)} to ${fmt.auto(last.score)}.`
}
