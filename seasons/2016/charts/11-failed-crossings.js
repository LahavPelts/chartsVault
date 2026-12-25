import { d3, frame, xAxis, yAxis, refLine, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy, summarise } from '../../../lib/data.js'

export const meta = {
  id: '2016-11',
  title: 'Which defenses cause the most failed crossings?',
  question: 'If a team can practise only a few defenses, which ones remove the most failures?',
  form: 'Pareto chart',
  family: 'composition',
  data: 'cycles_citrus1678.csv',
  scope: 'Four events in 2016, 1,101 failed crossings of 8,408 tries',
  shape: '[{ defense, fails, tries, share, running }] one row per defense, most failures first',
  read: 'A column is one defense’s share of all failed crossings, biggest first. The line adds the columns together from left to right. Where it passes 80%, you have found the few causes of most problems: those columns have colour. Counted by people watching.',
  adapt: 'Use it for any list of problems: reasons for fouls, broken parts, missed shots by zone. Change TARGET if 80% is not your goal.',
}

const TARGET = 0.8

export function prepare({ cycles_citrus1678 }) {
  const rows = sortBy(summarise(cycles_citrus1678, 'defense_name', { fails: (g) => g.filter((r) => r.success === 0).length, tries: (g) => g.length }), 'fails', 'desc')
  const all = d3.sum(rows, (d) => d.fails), running = d3.cumsum(rows, (d) => d.fails)
  return rows.map((d, i) => ({ defense: d.defense_name, fails: d.fails, tries: d.tries, share: d.fails / all, running: running[i] / all }))
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500
  const f = frame(el, { height: 420, margin: { top: 24, left: 44, right: 8, bottom: wide ? 40 : 84 } })
  const x = d3.scaleBand(rows.map((d) => d.defense), [0, f.w]).padding(wide ? 0.4 : 0.24), y = d3.scaleLinear([0, 1.04], [f.h, 0])
  const middle = (d) => x(d.defense) + x.bandwidth() / 2, few = rows.findIndex((d) => d.running >= TARGET)

  legend(f, [{ label: 'share of failures', color: C.s1 }, { label: 'running total', color: C.ink2, shape: 'line' },
    { label: `${fmt.pct(TARGET)} of failures`, color: C.ink2, shape: 'dash' }])
  yAxis(f, y, { label: 'Share of all failed crossings', format: fmt.pct, ticks: 5 })
  const names = xAxis(f, x).selectAll('.tick text')
  if (wide) {   // long names take two lines
    names.text(null).selectAll('tspan').data((name) => name.replace(' de ', ' de\u00a0').split(' ')).join('tspan')
      .attr('x', 0).attr('dy', (word, i) => (i ? 13 : 8)).text((word) => word)
  } else names.attr('transform', 'rotate(-50)').attr('text-anchor', 'end').attr('dx', -6).attr('dy', 0)

  refLine(f, { y: TARGET, scale: y })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.defense), y(d.share), x.bandwidth(), f.h - y(d.share), 'up')).attr('fill', (d, i) => (i <= few ? C.s1 : C.muted))
  f.g.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 2).attr('d', d3.line(middle, (d) => y(d.running))(rows))
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', middle).attr('cy', (d) => y(d.running)).attr('r', 4).attr('fill', C.ink2).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows.slice(0, few + 1)).join('text').attr('class', (d, i) => (i === few ? 'strong halo' : 'halo'))
    .attr('x', (d) => middle(d) - 4).attr('y', (d) => y(d.running) - 9).attr('text-anchor', 'end').text((d) => fmt.pct(d.running))
  const text = (d) => ({
    title: d.defense,
    rows: [['Failed crossings', fmt.int(d.fails)], ['Share of all failures', fmt.pct(d.share)], ['Running total', fmt.pct(d.running)], ['Tries that fail', fmt.pct(d.fails / d.tries)]],
  })
  tip(marks, text)
  tip(dots, text, { focus: false })
}

export function takeaway(rows) {
  const first = rows[0], few = rows.findIndex((d) => d.running >= TARGET) + 1
  return `${first.defense} alone causes ${fmt.pct(first.share)} of all failures, but only ${fmt.pct(first.tries / d3.sum(rows, (d) => d.tries))} of tries. After that the failures are spread out: it takes ${few} of the ${rows.length} defenses to pass ${fmt.pct(TARGET)}. Practise ${first.defense} first.`
}
