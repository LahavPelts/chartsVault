import { d3, frame, xAxis, yAxis, legend, tip, textWidth, C } from '../../../lib/vault.js'

export const meta = {
  id: '2016-26',
  title: 'How high was the record each week?',
  question: 'When was the highest score of the season beaten, and by how much?',
  form: 'Step chart',
  family: 'time',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All official 2016 events in the world, 13,286 matches',
  shape: '[{ kind, week, record, isNew, best, event, ties }] one row per week for each kind of match',
  read: 'The line stays flat while the record stands and jumps when an alliance beats it. Small rings are the best score of a week that did not beat the record. Playoff alliances could earn 45 bonus points that did not exist in qualification matches, so those have their own line.',
  adapt: 'Any best-so-far value works: fastest cycle, most coral. Set KINDS to choose which matches count for each line.',
}

const KINDS = { 'All matches': () => true, 'Qualification matches only': (m) => m.level === 'qm' }
const SHORT = [/ (Regional|Division|Field)\b.*$/, /^.*(District|FIM|NE|IN|MAR|PNW)\b.* - /, / Event$/, /^FIRST /]   // cut from event names

export function prepare({ season_matches, events }) {
  const name = new Map(events.map((e) => [e.event, SHORT.reduce((s, cut) => s.replace(cut, ''), e.name)]))
  const weeks = d3.sort(new Set(season_matches.map((m) => m.week)))
  return Object.entries(KINDS).flatMap(([kind, test]) => {
    const played = d3.group(season_matches.filter(test), (m) => m.week)
    let record = 0
    return weeks.map((week) => {
      const g = played.get(week), best = d3.max(g, (m) => Math.max(m.red, m.blue)), isNew = best > record
      const places = new Set(g.filter((m) => Math.max(m.red, m.blue) === best).map((m) => name.get(m.event)))   // two events can share the best score
      record = Math.max(record, best)
      return { kind, week, record, isNew, best, event: [...places].join(' and '), ties: places.size - 1 }
    })
  })
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, kinds = [...new Set(rows.map((d) => d.kind))], color = (kind) => [C.s1, C.s3][kinds.indexOf(kind)]
  const f = frame(el, { height: 440, margin: { top: 26, left: 38, right: 8 } })
  const x = d3.scaleBand([...new Set(rows.map((d) => d.week))], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.record) * 1.1], [f.h, 0])

  legend(f, [...kinds.map((k) => ({ label: k, color: color(k), shape: 'line' })), { label: 'Best of the week, no record', color: C.ink2, shape: 'ring' }])
  xAxis(f, x, { label: 'Week of the season', format: (w) => (small ? w : `Week ${w}`) })
  yAxis(f, y, { label: 'Highest alliance score so far', ticks: 6 }).select('.axis-label').attr('y', -12)
  for (const kind of kinds) {
    const g = rows.filter((d) => d.kind === kind)
    const path = `M${x(g[0].week)},${y(g[0].record)}` + g.map((d) => `V${y(d.record)}H${x(d.week) + x.bandwidth()}`).join('')
    f.g.append('path').attr('fill', 'none').attr('stroke', color(kind)).attr('stroke-width', 2.5).attr('d', path)
  }
  // a new record sits where the line jumps; other weeks get a ring in the middle of their week
  const px = (d) => x(d.week) + (d.isNew ? 0 : x.bandwidth() / 2)
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', (d) => y(d.best)).attr('r', (d) => (d.isNew ? 5 : 3.5))
    .attr('fill', (d) => (d.isNew ? color(d.kind) : C.surface)).attr('stroke', (d) => (d.isNew ? C.surface : C.ink2)).attr('stroke-width', 1.5)
  tip(dots, (d) => ({ title: `Week ${d.week}: ${d.best} points`, rows: [[d.isNew ? 'New record at' : 'Best score at', d.event], [d.kind, `record is ${d.record}`, color(d.kind)]] }))

  const records = rows.filter((d) => d.isNew), text = f.g.append('g').style('pointer-events', 'none')
  // names go to the right of the dot, or to the left when the next jump is too close
  const place = (d) => (d.ties ? `${d.ties + 1} events` : d.event), pad = small ? 5 : 8
  const next = (d) => records.find((q) => q.kind === d.kind && q.week > d.week)
  const tight = (d) => d.week > rows[0].week && next(d) && !small && d.kind === kinds[0] && px(d) + pad + textWidth(place(d)) > px(next(d)) - 6
  const side = (group) => group.attr('x', (d) => px(d) + (tight(d) ? -pad : pad)).attr('text-anchor', (d) => (tight(d) ? 'end' : 'start'))
  side(text.append('g').selectAll('text').data(records).join('text').attr('class', 'strong halo')).attr('y', (d) => y(d.record) - (small || d.kind !== kinds[0] ? 7 : 19)).style('font-size', '13px').text((d) => d.record)
  if (!small) side(text.append('g').selectAll('text').data(records.filter((d) => d.kind === kinds[0])).join('text').attr('class', 'soft halo')).attr('y', (d) => y(d.record) - 6).text(place)
}

export function takeaway(rows) {
  const all = rows.filter((d) => d.kind === rows[0].kind), records = all.filter((d) => d.isNew), a = records[0], z = records.at(-1)
  const jump = d3.greatest(records.slice(1), (d) => d.record - records[records.indexOf(d) - 1].record), before = records[records.indexOf(jump) - 1].record
  return `The record grew from ${a.record} points in week ${a.week} to ${z.record} in week ${z.week}. The biggest jump, ${jump.record - before} points, came in week ${jump.week} (${jump.event}). The record was broken in ${records.length - 1} of the ${all.length - 1} weeks after the first.`
}
