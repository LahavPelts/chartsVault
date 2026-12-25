import { d3, frame, legend, bar, tip, cat, C } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-20',
  title: 'Where did the top teams earn their ranking points?',
  question: 'In which matches did the best-ranked teams collect ranking points, and from what?',
  form: 'Cumulative staircase',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2023, the 4 best-ranked teams, all qualification matches',
  shape: '[{ team, name, rank, total, steps: [{ nth, match, from, win, links, charge }] }] one row per team',
  read: 'Every match adds a step. Ranking points (RP) decide the ranking: 2 for a win and 1 for a tie, 1 for enough links (three pieces side by side), and 1 for enough charge station points. A grey column marks a perfect match of 4. The dashed line is a team that gets 4 in every match.',
  adapt: 'Set EVENT and SHOW. For another season change PARTS to its own ranking point rules.',
}

const EVENT = '2023iscmp'
const SHOW = 4
const PARTS = {
  win: ['Win', (r) => ({ W: 2, T: 1 })[r.result] ?? 0],
  links: ['Links bonus', (r) => r.rp1],
  charge: ['Charge station bonus', (r) => r.rp2],
}
const PERFECT = 4

export function prepare({ matches, teams }) {
  const played = groupBy(sortBy(robotRows(matches.filter((r) => r.event === EVENT && r.level === 'qm')), 'num'), 'team')
  return sortBy(teams.filter((t) => t.event === EVENT), 'rank').slice(0, SHOW).map((t) => {
    let total = 0
    const steps = played.get(t.team).map((r, i) => {
      const step = { nth: i + 1, match: r.num, from: total, ...Object.fromEntries(Object.entries(PARTS).map(([key, [, points]]) => [key, points(r)])) }
      total += height(step)
      return step
    })
    return { team: t.team, name: t.name, rank: t.rank, total, steps }
  })
}
const height = (s) => d3.sum(Object.keys(PARTS), (key) => s[key])
const perfect = (d) => d.steps.filter((s) => height(s) === PERFECT).length

export function draw(el, rows) {
  const keys = Object.keys(PARTS), color = cat(keys), cols = (el.clientWidth || 720) < 560 ? 1 : 2, lines = Math.ceil(rows.length / cols)
  const f = frame(el, { height: lines * (cols > 1 ? 235 : 190) + 40, margin: { top: 32, left: 30, right: 10, bottom: 38 } })
  const gx = 36, gy = 44, pw = (f.w - gx * (cols - 1)) / cols, ph = (f.h - gy * (lines - 1)) / lines
  const longest = d3.max(rows, (d) => d.steps.length)
  const x = d3.scaleBand(d3.range(1, longest + 1), [0, pw]), y = d3.scaleLinear([0, PERFECT * longest], [ph, 0])

  legend(f, [...keys.map((key) => ({ label: PARTS[key][0], color: color(key) })), { label: 'All 4 points in one match', color: C.faint }])
  const panels = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % cols) * (pw + gx)},${Math.floor(i / cols) * (ph + gy)})`)
  panels.each(function (d) {
    const g = d3.select(this)
    g.append('g').selectAll('rect').data(d.steps.filter((s) => height(s) === PERFECT)).join('rect').attr('x', (s) => x(s.nth) + 1).attr('width', x.bandwidth() - 2)
      .attr('height', ph).attr('fill', C.faint)
    const rp = d3.axisLeft(y).tickValues(d3.range(0, PERFECT * longest + 1, 10)).tickSizeOuter(0).tickSizeInner(-pw).tickPadding(6)
    g.append('g').attr('class', 'axis').call(rp).select('.domain').remove()
    g.append('g').attr('class', 'axis').attr('transform', `translate(0,${ph})`).call(d3.axisBottom(x).tickSize(0).tickPadding(7))
    // the line a team would follow with four points in every match
    g.append('line').attr('class', 'ref').attr('y1', ph).attr('x2', pw).attr('y2', 0).style('stroke', C.axis)

    const step = g.append('g').selectAll('g').data(d.steps).join('g')
    step.append('rect').attr('x', (s) => x(s.nth)).attr('width', x.bandwidth()).attr('height', ph).attr('fill', 'transparent')
    step.selectAll('path').data((s) => {
      const parts = keys.filter((k) => s[k]); let at = s.from
      return parts.map((key, i) => { const b = { key, nth: s.nth, from: at, to: at + s[key], last: i === parts.length - 1 }; at = b.to; return b })
    }).join('path').attr('d', (b) => bar(x(b.nth) + 1, y(b.to) + 1, x.bandwidth() - 2, y(b.from) - y(b.to) - 1, 'up', b.last ? 2 : 0)).attr('fill', (b) => color(b.key))
    const tread = d3.line((p) => p[0], (p) => p[1])
    g.append('path').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 1.5).attr('stroke-linejoin', 'round').style('pointer-events', 'none')
      .attr('d', tread([[0, ph], ...d.steps.flatMap((s) => [[x(s.nth), y(s.from + height(s))], [x(s.nth) + x.bandwidth(), y(s.from + height(s))]])]))
    g.append('text').attr('class', 'strong').attr('y', -10).text(`${d.rank}. ${d.team} ${d.name}`)
    g.append('text').attr('class', 'soft').attr('x', pw).attr('y', -10).attr('text-anchor', 'end').text(`${d.total} RP, ${perfect(d)} perfect`)
    tip(step, (s) => ({ title: `${d.team}, qualification ${s.match}`, rows: [...keys.map((k) => [PARTS[k][0], s[k], color(k)]), ['Total so far', s.from + height(s)]] }))
  })
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 32).attr('text-anchor', 'end').text('Match of this team, in the order played')
}

const names = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)

export function takeaway(rows) {
  const steps = rows.flatMap((d) => d.steps), full = steps.filter((s) => height(s) === PERFECT).length
  const missed = Object.entries(PARTS).map(([key, [name]]) => ({ name: name.toLowerCase(), n: steps.filter((s) => !s[key]).length })).sort((a, b) => b.n - a.n)[0]
  const most = d3.max(rows, perfect), best = rows.filter((d) => perfect(d) === most).map((d) => d.team)
  return `These ${rows.length} teams got all 4 points in ${full} of their ${steps.length} chances. ${names(best)} did it most often (${most}${best.length > 1 ? ' each' : ''}). What they missed most was the ${missed.name.replace('win', 'win itself')}: ${missed.n} times.`
}
