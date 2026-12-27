import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2018-37',
  title: 'Where is this team heading?',
  question: 'Given how its rating has moved so far, where could a team be ten matches from now?',
  form: 'Forecast fan',
  family: 'prediction',
  data: 'epa_history.csv',
  scope: 'Team 1690 Orbit, its last 40 matches of 2018, the final 10 hidden from the forecast',
  shape: '[{ match, known, real, spread }] one row per match; spread is null before the forecast starts',
  read: 'The line is the team’s rating: points it adds in a match (EPA). The bands show where it could go next: half of the futures stay in the strongest band, 80% in the middle one, 95% in the widest. Their width comes from how much this team’s own rating moved over 1 to 10 matches. The middle stays flat on purpose, because for most teams a rise slows down late in the season. Dots show what really happened.',
  adapt: 'Set TEAM. To forecast matches nobody has played yet, set HIDE to 0 and the dots disappear.',
}

const TEAM = 1690, AHEAD = 10, HIDE = 10, WINDOW = 30
const BANDS = [{ share: 0.95, z: 1.96, color: C.s1, opacity: 0.16 }, { share: 0.8, z: 1.282, color: C.s1, opacity: 0.2 }, { share: 0.5, z: 0.674, color: C.s1, opacity: 0.3 }]

export function prepare({ epa_history }) {
  const all = epa_history.filter((r) => r.team === TEAM).map((r) => r.epa), last = all.length - HIDE, past = all.slice(last - WINDOW, last)
  const known = past.map((v, i) => ({ match: last - WINDOW + 1 + i, known: v, real: v, spread: null }))
  // typical size of a change over `step` matches, measured on the past only
  const moved = (step) => Math.sqrt(d3.mean(past.slice(step), (v, i) => (v - past[i]) ** 2))
  return [...known, ...d3.range(1, AHEAD + 1).map((step) => ({ match: last + step, known: past.at(-1), real: all[last + step - 1] ?? null, spread: moved(step) }))]
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 24, right: 44 } })
  const past = rows.filter((d) => d.spread === null), now = past.at(-1), next = rows.filter((d) => d.spread !== null), fan = [{ ...now, spread: 0 }, ...next], end = next.at(-1)
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.match), [0, f.w])
  const y = d3.scaleLinear([-3 + d3.min([...past.map((d) => d.known), end.known - 2 * end.spread]), 3 + d3.max([...past.map((d) => d.known), end.known + 2 * end.spread])], [f.h, 0])

  legend(f, [{ label: 'rating so far', color: C.s1, shape: 'line' }, { label: 'what really happened', color: C.ink, shape: 'dot' }])
  xAxis(f, x, { label: 'Match of the season' })
  yAxis(f, y, { label: 'Points added per match (EPA)' })
  f.g.append('g').selectAll('path').data(BANDS).join('path')
    .attr('d', (b) => d3.area((d) => x(d.match), (d) => y(d.known - b.z * d.spread), (d) => y(d.known + b.z * d.spread)).curve(d3.curveMonotoneX)(fan)).attr('fill', (b) => b.color).attr('fill-opacity', (b) => b.opacity)
  f.g.append('line').attr('x1', x(now.match)).attr('x2', x(end.match)).attr('y1', y(now.known)).attr('y2', y(now.known)).attr('stroke', C.s1).attr('stroke-width', 1)
  f.g.append('path').attr('d', d3.line((d) => x(d.match), (d) => y(d.known))(past)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5)
  f.g.append('line').attr('x1', x(now.match)).attr('x2', x(now.match)).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'soft halo').attr('x', x(now.match) - 6).attr('y', f.h - 8).attr('text-anchor', 'end').text('forecast starts here')
  f.g.append('g').selectAll('text').data(BANDS).join('text').attr('x', f.w + 6).attr('y', (b) => y(end.known + b.z * end.spread) + 4).attr('class', 'soft').text((b) => fmt.pct(b.share))
  f.g.append('g').selectAll('circle').data(next.filter((d) => d.real !== null)).join('circle').attr('cx', (d) => x(d.match)).attr('cy', (d) => y(d.real)).attr('r', f.w < 500 ? 3 : 4).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 1.5)

  const at = new Map(rows.map((d) => [d.match, d]))
  crosshair(f, { xs: rows.map((d) => d.match), x, dots: (m) => [{ y: y(at.get(m).known), color: C.s1 }] }, (m) => {
    const d = at.get(m), range = (z) => `${fmt.int(d.known - z * d.spread)} to ${fmt.int(d.known + z * d.spread)}`
    return { title: `Match ${m}`, rows: d.spread === null ? [['Rating', fmt.one(d.known)]] : [...BANDS.map((b) => [`${fmt.pct(b.share)} range`, range(b.z)]), ...(d.real === null ? [] : [['Really', fmt.one(d.real)]])] }
  })
}

export function takeaway(rows) {
  const end = rows.at(-1), low = end.known - 1.282 * end.spread, high = end.known + 1.282 * end.spread
  const start = `From ${fmt.int(end.known)} points, the forecast for ${TEAM} ten matches later was ${fmt.int(low)} to ${fmt.int(high)}, with 80% certainty.`
  if (end.real === null) return start
  return `${start} It really reached ${fmt.int(end.real)}, ${end.real > high ? 'better than nine out of ten forecasts' : end.real < low ? 'below that range' : 'inside that range'}.`
}
