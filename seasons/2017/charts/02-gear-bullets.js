import { d3, frame, xAxis, yAxis, legend, bar, tip, C, roomFor, fmt } from '../../../lib/vault.js'
import { summarise, top } from '../../../lib/data.js'
import { mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2017-02',
  title: 'Who carries their share of the gears?',
  question: 'Four rotors need 12 gears carried by three robots. Which robots deliver the four that are their share?',
  form: 'Bullet bars',
  family: 'comparison',
  data: 'scouting_calb4201.csv',
  scope: 'Los Angeles Regional 2017, qualification matches 1 to 56, the 24 best gear robots of 60',
  shape: '[{ team, gears, matches, lower, middle, upper, robots }] one row per robot; the last four describe the whole event',
  read: 'The bar is the robot’s average number of gears per match, auto included, counted by scouts. The upright tick is the target of 4. The grey bands cut all robots at the event into four equal groups, so you see how good “good” is. Each robot was watched in only 4 to 6 matches.',
  adapt: 'Set TARGET to what one robot must do in your game: a third of what the alliance needs for its ranking point.',
}

const TARGET = 4, SHOW = 24

export function prepare({ scouting_calb4201 }) {
  const all = summarise(scouting_calb4201, 'team', { gears: (g) => mean(g.map((r) => r.teleop_gears + r.auto_gear)), matches: (g) => g.length })
  const [lower, middle, upper] = [0.25, 0.5, 0.75].map((p) => quantile(all.map((d) => d.gears), p))
  return top(all, SHOW, 'gears').map((d) => ({ ...d, lower, middle, upper, robots: all.length }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 14 + rows.length * 22 + 44, margin: { top: 4, left: roomFor(rows.map((d) => d.team)), right: 40 } })
  const x = d3.scaleLinear([0, Math.max(TARGET, rows[0].gears) + 0.5], [0, f.w])
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.2), h = y.bandwidth()
  const shade = (part) => `color-mix(in srgb, ${C.muted} ${part}%, ${C.surface})`
  const bands = (d) => [[0, d.lower, 'lowest quarter', 85], [d.lower, d.middle, 'second', 58], [d.middle, d.upper, 'third', 36], [d.upper, x.domain()[1], 'best quarter', 17]]

  legend(f, [{ label: 'Gears per match', color: C.s1 }, { label: `Target: ${TARGET} gears`, color: C.ink, shape: 'line' }])
  legend(f, bands(rows[0]).map(([, , label, part]) => ({ label, color: shade(part) })), { title: 'All robots at the event:' })
  xAxis(f, x, { label: 'Gears per match', values: d3.range(0, x.domain()[1]), format: fmt.int })
  yAxis(f, y)

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  row.selectAll('rect').data(bands).join('rect').attr('x', (b) => x(b[0])).attr('width', (b) => x(b[1]) - x(b[0])).attr('height', h).attr('fill', (b) => shade(b[3]))
  row.append('path').attr('d', (d) => bar(0, h * 0.28, x(d.gears), h * 0.44)).attr('fill', C.s1)
  row.append('rect').attr('x', x(TARGET) - 1.5).attr('y', h * 0.1).attr('width', 3).attr('height', h * 0.8).attr('fill', C.ink)
  row.append('text').attr('class', 'strong').attr('x', f.w + 7).attr('y', h / 2 + 4).text((d) => fmt.one(d.gears))
  tip(row, (d) => ({ title: `Team ${d.team}`, rows: [['Gears per match', fmt.one(d.gears), C.s1], ['Share of the target', fmt.pct(d.gears / TARGET)], ['Middle robot at the event', fmt.one(d.middle)], ['Matches watched', d.matches]] }))
}

export function takeaway(rows) {
  const { middle, robots } = rows[0], made = rows.filter((d) => d.gears >= TARGET)
  const who = made.length ? `Only ${made.length} of ${robots} robots ${made.length === 1 ? 'reaches' : 'reach'} ${TARGET} gears a match: ${made.length === 1 ? 'team' : 'teams'} ${made.map((d) => d.team).join(' and ')}` : `None of the ${robots} robots reaches ${TARGET} gears a match`
  return `${who}. The middle robot of the event delivers ${fmt.one(middle)}, so three like it would bring only about ${fmt.int(3 * middle)} of the ${3 * TARGET} gears needed.`
}
