import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, matchOrder, sortBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-23',
  title: 'Who is getting better during the event?',
  question: 'Which robots scored more in their last three matches than before?',
  form: 'Sparkline table',
  family: 'time',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, the 10 robots of 60 that improved most, 90 qualification matches',
  shape: '[{ team, points: [6, 9, ...], before, last, change }] one row per robot, biggest rise first; points in the order played',
  read: 'The small line shows the piece points of one robot, match by match: 2 for a hatch panel, 3 for cargo. The coloured end is its last three matches and the thin level line is its average before them. All small lines use the same height scale. Three matches are few, and partners and opponents change, so a rise is a reason to go and look at the robot, not proof. Counted by scouts.',
  adapt: 'Works for any number per robot per match. Change points() and LAST.',
}

const SHOW = 10, LAST = 3, MIN_MATCHES = 7
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const points = (r) => 2 * placed(r, 'hatch') + 3 * placed(r, 'cargo')

export function prepare({ scouting_4611_ohcl }) {
  const rows = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team')].filter(([, g]) => g.length >= MIN_MATCHES).map(([team, g]) => {
    const all = sortBy(g, (r) => matchOrder(r.match)).map(points), before = mean(all.slice(0, -LAST)), last = mean(all.slice(-LAST))
    return { team, points: all, before, last, change: last - before }
  })
  return top(rows, SHOW, 'change')
}

export function draw(el, rows) {
  const root = panel(el), narrow = el.clientWidth < 500, w = el.clientWidth - (narrow ? 230 : 414), h = narrow ? 36 : 44
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.points.length) - 1], [4, w - 6]), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.points))], [h - 5, 5])
  const table = root.append('table')
  table.append('thead').append('tr').selectAll('th').data(['Team', narrow ? 'Piece points' : 'Piece points, match by match', 'Before', `Last ${LAST}`, 'Change']).join('th').style('text-align', (t, i) => (i === 1 ? 'left' : null)).style('padding', (t, i) => (narrow ? '5px 4px' : i === 4 ? '5px 118px 5px 8px' : null)).text((t) => t)
  const row = table.append('tbody').selectAll('tr').data(rows).join('tr')
  const cell = (text) => row.append('td').style('padding', narrow ? '2px 4px' : '2px 8px').style('font-size', '13px').text(text)
  cell((d) => d.team).style('font-weight', 650)

  const spark = row.append('td').style('padding', '2px 4px').style('text-align', 'left').append('svg').attr('width', w).attr('height', h)
  const line = (from) => (d) => d3.line((v, i) => x(i + from(d)), y)(d.points.slice(from(d))), tail = (d) => d.points.length - LAST
  spark.append('path').attr('d', (d) => d3.area((v, i) => x(i), h - 5, y)(d.points)).attr('fill', C.faint)
  spark.append('line').attr('x1', x(0)).attr('x2', (d) => x(d.points.length - 1)).attr('y1', (d) => y(d.before)).attr('y2', (d) => y(d.before)).attr('stroke', C.axis)
  spark.append('path').attr('d', line(() => 0)).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  spark.append('path').attr('d', line(tail)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  spark.append('g').selectAll('circle').data((d) => d.points.slice(-LAST).map((v, i) => ({ v, i: i + tail(d) }))).join('circle').attr('cx', (p) => x(p.i)).attr('cy', (p) => y(p.v)).attr('r', 3.5).attr('fill', C.s1).attr('stroke', C.surface)

  cell((d) => fmt.one(d.before)).style('color', C.ink2)
  cell((d) => fmt.one(d.last))
  const change = cell((d) => fmt.signed(d.change)).style('font-weight', 650)
  if (!narrow) change.append('span').style('display', 'inline-block').style('width', '100px').style('margin-left', '10px').style('vertical-align', 'middle').append('span').style('display', 'block').style('height', '12px').style('border-radius', '0 3px 3px 0')
    .style('background', C.s1).style('width', (d) => `${Math.max(0, 100 * d.change / rows[0].change)}%`)
  tip(row, (d) => ({ title: `Team ${d.team}`, rows: [['Points per match', d.points.join(', ')], ['Average before', fmt.one(d.before)], [`Average of last ${LAST}`, fmt.one(d.last)]] }))
}

export function takeaway(rows) {
  const [first] = rows, strong = d3.greatest(rows, (d) => d.last)
  const lead = `${first.team} rose most, from ${fmt.one(first.before)} to ${fmt.one(first.last)} piece points a match.`
  return `${lead} ${strong === first ? 'It also has the best finish of these robots.' : `${strong.team} ends strongest of these ${rows.length} with ${fmt.one(strong.last)}, up ${fmt.one(strong.change)}, and an average over the whole event would hide that.`}`
}
