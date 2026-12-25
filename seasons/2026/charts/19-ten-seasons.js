import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2026-19',
  title: 'Is FRC bigger than before the pandemic?',
  question: 'How did the number of teams, new teams and events change over ten seasons?',
  form: 'Year-over-year lines',
  family: 'time',
  data: 'ten_seasons.csv',
  scope: 'All official FRC events, 2016 to 2026',
  shape: '[{ year, teams, events, rookies, short }] one row per season, oldest first',
  read: 'Three small charts share the years at the bottom. Each has its own scale that starts at zero, so compare shapes, not heights. Rookies are teams in their first season. The 2020 season stopped after two weeks because of the pandemic (hollow dot), and in 2021 there were no normal events, so the lines have a gap. Official numbers: only teams and events that played matches are counted.',
  adapt: 'List any yearly numbers in PANELS as [column, name]. Two to four panels fit on one page.',
}

const PANELS = [['teams', 'Teams that played'], ['events', 'Events'], ['rookies', 'Rookie teams']]
const SHORT = 2020, BEFORE = 2019   // the season that was cut short, and the last normal one before it

export function prepare({ ten_seasons }) {
  return d3.sort(ten_seasons, (d) => d.year).map(({ year, teams, events, rookies }) => ({ year, teams, events, rookies, short: year === SHORT }))
}

export function draw(el, rows) {
  const high = 118, gap = 44, f = frame(el, { height: PANELS.length * (high + gap) + 24, margin: { top: 32, bottom: 36, left: 46, right: 24 } }), narrow = f.w < 460
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.year), [8, f.w - 8]), years = d3.range(rows[0].year, rows.at(-1).year + 1), full = rows.filter((d) => !d.short)
  xAxis(f, x, { values: narrow ? years.filter((y) => y % 2 === 0) : years, format: d3.format('d') })
  f.g.append('rect').attr('x', x(SHORT) + 12).attr('y', -6).attr('width', x(SHORT + 2) - x(SHORT) - 24).attr('height', f.h + 6).attr('fill', C.faint)
  f.g.append('text').attr('class', 'soft').attr('x', x(SHORT + 1)).attr('y', high / 2).attr('text-anchor', 'middle').selectAll('tspan')
    .data(narrow ? ['no', 'events'] : ['no normal', 'events']).join('tspan').attr('x', x(SHORT + 1)).attr('dy', (d, i) => i * 14).text((d) => d)

  PANELS.forEach(([key, name], i) => {
    const p = { ...f, h: high, margin: { ...f.margin, top: 30 }, g: f.g.append('g').attr('transform', `translate(0,${i * (high + gap)})`) }
    const y = d3.scaleLinear([0, d3.max(rows, (d) => d[key])], [high, 0]).nice(4)
    yAxis(p, y, { ticks: 3 })
    p.g.append('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', -14).style('font-size', '13px').text(name)
    p.g.append('path').attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
      .attr('d', d3.line((d) => x(d.year), (d) => y(d?.[key])).defined((d) => d[key] !== undefined && !d.short)(years.map((year) => rows.find((r) => r.year === year) ?? { year })))
    // the drop into the short season is not real shrinking, so it is only hinted at
    const [before, cut] = [BEFORE, SHORT].map((year) => rows.find((d) => d.year === year))
    p.g.append('line').attr('x1', x(BEFORE)).attr('y1', y(before[key])).attr('x2', x(SHORT)).attr('y2', y(cut[key])).attr('stroke', C.muted).attr('stroke-width', 1.5)
    const marks = p.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.year)).attr('cy', (d) => y(d[key])).attr('r', 4.5)
      .attr('fill', (d) => (d.short ? C.surface : C.s1)).attr('stroke', (d) => (d.short ? C.s1 : C.surface)).attr('stroke-width', 2)
    const named = new Set([rows[0], rows.find((d) => d.year === BEFORE), d3.greatest(full, (d) => d[key]), d3.least(full, (d) => d[key]), rows.at(-1)])
    const below = (d) => { const i = rows.indexOf(d), beside = rows[i ? i - 1 : 1]; return (d === rows[0] || d === rows.at(-1) || d.year > SHORT) && (beside.short || beside[key] > d[key]) }   // away from the line
    p.g.append('g').selectAll('text').data([...named]).join('text').attr('class', 'strong halo').attr('x', (d) => x(d.year))
      .attr('y', (d) => y(d[key]) + (below(d) ? 17 : -9)).attr('text-anchor', 'middle').text((d) => fmt.int(d[key]))
    tip(marks, (d) => ({ title: d.short ? `${d.year}, cut short` : String(d.year), rows: PANELS.map(([k, n]) => [n, fmt.int(d[k])]) }))
  })
}

export function takeaway(rows) {
  const now = rows.at(-1), then = rows.find((d) => d.year === BEFORE)
  const change = (key) => { const c = now[key] / then[key] - 1; return Math.abs(c) < 0.005 ? 'the same number' : `${fmt.pct(Math.abs(c))} ${c > 0 ? 'more' : 'fewer'}` }
  return `Compared with ${BEFORE}, ${now.year} had ${change('events')} events, but ${change('teams')} teams and ${change('rookies')} rookies. ${now.teams < then.teams && now.events > then.events ? 'Fewer teams play, and they have more events to choose from.' : ''}`.trim()
}
