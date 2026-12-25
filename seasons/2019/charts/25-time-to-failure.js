import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2019-25',
  title: 'When in a match do robots stop working?',
  question: 'What share of robots is still running at each second, and is there a dangerous moment?',
  form: 'Survival curve',
  family: 'time',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, 60 robots in 90 qualification matches, 519 robot starts',
  shape: '[{ second, stopped, running, robots, share, low, high }] one row per second at which a robot stopped, plus the start and the end',
  read: 'Every robot counts once for each match it starts. The line starts at 100% and steps down each time a robot breaks or loses power for the rest of the match. A steep part is a dangerous time; a flat part is safe. The band shows how far luck alone could move the line. The axis starts at 90%, not at zero, because almost every robot survives. Scouts wrote down the clock, so times are rough. Robots that never came to the field, and three reports with a missing or unclear time, are left out.',
  adapt: 'Works for anything that ends at some moment: battery life, days until a repair. You need the time of the end, or that it never ended.',
}

const MATCH = 150, PHASES = [['Sandstorm', 0, 15], ['Drivers can see', 15, 130], ['Last 20 s', 130, 150]]

export function prepare({ scouting_4611_ohcl }) {
  // fail_clock_sec is the match clock, so it counts down. The one robot marked as stopped at 150 did score, so that time is wrong.
  const usable = (r) => (r.failed ? r.fail_clock_sec !== null && r.fail_clock_sec < MATCH : r.fail_clock_sec === null)
  const robots = scouting_4611_ohcl.filter((r) => r.showed_up && usable(r)), n = robots.length
  const stops = d3.rollups(robots.filter((r) => r.failed), (g) => g.length, (r) => MATCH - r.fail_clock_sec)
  let running = n
  return sortBy([[0, 0], ...stops, [MATCH, 0]], (s) => s[0]).map(([second, stopped]) => {
    running -= stopped
    const { rate, low, high } = rateInterval(running, n)
    return { second, stopped, running, robots: n, share: rate, low, high }
  })
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 42, left: 48, right: 58 } }), stops = rows.filter((d) => d.stopped)
  const x = d3.scaleLinear([0, MATCH], [0, f.w]), y = d3.scaleLinear([Math.min(0.9, d3.min(rows, (d) => d.low)), 1], [f.h, 0]).nice()
  legend(f, [{ label: 'Robots still running', color: C.s1, shape: 'line' }, { label: '95% range', color: 'var(--q2)' }, { label: 'One robot stopped', color: C.s2, shape: 'dot' }])
  f.g.append('g').selectAll('rect').data(PHASES.filter((p, i) => i !== 1)).join('rect').attr('x', (p) => x(p[1])).attr('width', (p) => x(p[2]) - x(p[1])).attr('height', f.h).attr('fill', C.faint)
  f.g.append('g').selectAll('text').data(PHASES).join('text').attr('class', 'soft').attr('x', (p, i) => (i === 0 ? 0 : i === 1 ? x((p[1] + p[2]) / 2) : f.w)).attr('y', -7).attr('text-anchor', (p, i) => ['start', 'middle', 'end'][i]).text((p) => p[0])

  const step = d3.curveStepAfter
  f.g.append('path').attr('d', d3.area((d) => x(d.second), (d) => y(d.low), (d) => y(d.high)).curve(step)(rows)).attr('fill', 'var(--q2)')
  xAxis(f, x, { label: 'Time since the start of the match', values: d3.range(0, MATCH + 1, 30), format: clock })
  yAxis(f, y, { label: 'Share of robots still running (axis starts at 90%)', format: fmt.pct, ticks: 5 }).select('.axis-label').attr('y', -26)
  f.g.append('path').attr('d', d3.line((d) => x(d.second), (d) => y(d.share)).curve(step)(rows)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5)
  const each = stops.flatMap((d) => d3.range(d.stopped).map((i) => ({ ...d, i })))
  f.g.append('g').selectAll('circle').data(each).join('circle').attr('cx', (d) => x(d.second)).attr('cy', (d) => f.h - 9 - 10 * d.i).attr('r', 4).attr('fill', C.s2).attr('stroke', C.surface)
  const end = f.g.append('g').attr('transform', `translate(${f.w + 8},${y(rows.at(-1).share)})`)
  end.append('text').attr('class', 'strong').attr('y', 4).style('font-size', '15px').text(fmt.pct1(rows.at(-1).share))
  end.append('text').attr('class', 'soft').attr('y', 18).text('finish')
  const last = (s) => rows.filter((d) => d.second <= s).at(-1)
  crosshair(f, { xs: d3.range(0, MATCH + 1, 5), x, dots: (s) => [{ y: y(last(s).share), color: C.s1 }] },
    (s) => ({ title: `At ${clock(s)}`, rows: [['Still running', `${last(s).running} of ${last(s).robots} starts`, C.s1], ['Share', fmt.pct1(last(s).share)], ['95% range', `${fmt.pct1(last(s).low)} to ${fmt.pct1(last(s).high)}`]] }))
}

export function takeaway(rows) {
  const end = rows.at(-1), stopped = end.robots - end.running, half = rows.find((d) => end.robots - d.running >= stopped / 2)
  return `In ${stopped} of ${end.robots} starts the robot stopped before the end, spread over the whole match: half of them by ${clock(half.second)}. It sounds rare, but with three robots at this rate about 1 alliance in ${Math.round(1 / (1 - end.share ** 3))} finishes with fewer than three.`
}
