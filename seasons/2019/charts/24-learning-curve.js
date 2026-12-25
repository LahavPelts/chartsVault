import { d3, frame, xAxis, yAxis, refLine, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { linearFit, median, quantile, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2019-24',
  title: 'How fast do teams learn the game?',
  question: 'After how many matches is a team close to its final strength?',
  form: 'Learning curve',
  family: 'time',
  data: 'epa_history.csv',
  scope: 'Teams with at least 50 matches in 2019, each followed for its first 50 matches',
  shape: '[{ match, middle, low, high, curve, teams }] one row per match number; shares of the rating after the last one',
  read: 'Each dot is the middle team after that many matches: how much of its later rating it already has. The rating is EPA, the points a robot is expected to add per match. It moves a little after every match, so it follows real progress with a small delay, and it starts from last season’s results, not from zero. The band holds the middle half of the teams. The curve is a fitted learning curve: quick at first, then slower and slower. Only teams that went far play 50 matches, so this shows strong teams, not every team.',
  adapt: 'Works for any skill that settles: cycle time, climb success, scout accuracy. MATCHES sets how long every team is followed, TARGET the line to reach.',
}

const MATCHES = 50, TARGET = 0.9

/** Best curve of the form limit - gap * e^(-match / speed): tries many speeds, and a straight line fit gives the rest. */
function fitCurve(ys) {
  const tries = d3.range(2, 150, 0.5).map((speed) => {
    const decay = ys.map((_, i) => Math.exp(-(i + 1) / speed)), fit = linearFit(decay, ys)
    return { speed, fit, miss: sum(ys.map((v, i) => (v - fit.predict(decay[i])) ** 2)) }
  })
  const { speed, fit } = d3.least(tries, (t) => t.miss)
  return (match) => fit.predict(Math.exp(-match / speed))
}

export function prepare({ epa_history }) {
  const teams = [...groupBy(epa_history, 'team').values()].filter((g) => g.length >= MATCHES).map((g) => g.slice(0, MATCHES).map((r) => r.epa / g[MATCHES - 1].epa))
  const at = d3.range(MATCHES).map((i) => teams.map((t) => t[i])), curve = fitCurve(at.map(median))
  return at.map((v, i) => ({ match: i + 1, middle: median(v), low: quantile(v, 0.25), high: quantile(v, 0.75), curve: curve(i + 1), teams: teams.length }))
}

const reached = (rows) => rows.find((d) => d.curve >= TARGET)

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 28, left: 48 } }), hit = reached(rows)
  const x = d3.scaleLinear([1, rows.length], [6, f.w - 6]), y = d3.scaleLinear([Math.min(0.5, d3.min(rows, (d) => d.low)), d3.max(rows, (d) => d.high)], [f.h, 0]).nice()
  legend(f, [{ label: 'Middle team', color: C.s1, shape: 'dot' }, { label: 'Fitted learning curve', color: C.s1, shape: 'line' }, { label: 'Middle half of the teams', color: 'var(--q2)' }])
  xAxis(f, x, { label: 'Matches played this season', values: [1, ...d3.range(10, rows.length + 1, 10)] })
  f.g.append('path').attr('d', d3.area((d) => x(d.match), (d) => y(d.low), (d) => y(d.high))(rows)).attr('fill', 'var(--q2)')
  yAxis(f, y, { label: `Share of the rating after ${rows.length} matches (axis does not start at 0)`, format: fmt.pct })
  refLine(f, { y: TARGET, scale: y, label: `goal: ${fmt.pct(TARGET)}`, anchor: 'start' })

  f.g.append('path').attr('d', d3.line((d) => x(d.match), (d) => y(d.curve))(rows)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.match)).attr('cy', (d) => y(d.middle)).attr('r', f.w < 500 ? 2.5 : 4).attr('fill', C.s1).attr('stroke', C.surface)
  if (hit) {
    f.g.append('line').attr('class', 'ref').attr('x1', x(hit.match)).attr('x2', x(hit.match)).attr('y1', y(TARGET)).attr('y2', f.h)
    f.g.append('circle').attr('cx', x(hit.match)).attr('cy', y(hit.curve)).attr('r', 7).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
    f.g.append('text').attr('class', 'strong halo').attr('x', x(hit.match) + 8).attr('y', f.h - 12).style('font-size', '13px').text(`Match ${hit.match}`)
  }
  crosshair(f, { xs: rows.map((d) => d.match), x, dots: (m) => [{ y: y(rows[m - 1].middle), color: C.s1 }] },
    (m) => { const d = rows[m - 1]; return { title: `After ${m} match${m === 1 ? '' : 'es'}`, rows: [['Middle team', fmt.pct(d.middle)], ['Middle half', `${fmt.pct(d.low)} to ${fmt.pct(d.high)}`], ['Fitted curve', fmt.pct(d.curve)], ['Teams', d.teams]] } })
}

export function takeaway(rows) {
  const hit = reached(rows), rise = (a, b) => Math.round(100 * (rows[b - 1].curve - rows[a - 1].curve)), n = rows.length
  return `The middle team starts at ${fmt.pct(rows[0].middle)} of its later rating and ${hit ? `needs about ${hit.match} matches to reach ${fmt.pct(TARGET)}` : `does not reach ${fmt.pct(TARGET)}`}. Learning slows down: ${rise(1, 11)} percentage points in the first 10 matches, ${rise(n - 10, n)} in the last 10.`
}
