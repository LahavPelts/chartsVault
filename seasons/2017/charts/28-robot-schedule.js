import { d3, frame, legend, alliance, tip, C } from '../../../lib/vault.js'
import { robotRows, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-28',
  title: 'When does each robot on our list play?',
  question: 'When can we watch or talk to a team, and who has almost no time between matches?',
  form: 'Swimlanes',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district event 1 2017, qualification matches of 8 robots, planned times',
  shape: '[{ team, name, day, match, hour, alliance, rest }] one row per robot and match, rest = minutes since its last match that day',
  read: 'Every lane is one robot and every block is one match, in the colour of its alliance. On a wide screen the match number is inside. Time runs from left to right in local hours. Empty space is time in the pit.',
  adapt: 'Put your own pick list in LIST. Set UTC_HOURS to the time zone of the event and MATCH_MINUTES to the time between two matches.',
}

const EVENT = '2017isde1'
const LIST = [1574, 2230, 6740, 5990, 1937, 4338, 3316, 1942]
const UTC_HOURS = 2       // local time = UTC + 2
const MATCH_MINUTES = 9

export function prepare({ matches, teams }) {
  const name = new Map(teams.map((t) => [t.team, t.name])), robots = robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm'))
  return LIST.flatMap((team) => {
    const local = sortBy(robots.filter((r) => r.team === team), 'time').map((r) => ({ ...r, minute: r.time / 60 + UTC_HOURS * 60 }))
    return local.map((r, i) => {
      const day = Math.floor(r.minute / 1440), before = local[i - 1]
      return { team, name: name.get(team), day, match: r.num, hour: (r.minute - day * 1440) / 60, alliance: r.alliance, rest: before && Math.floor(before.minute / 1440) === day ? r.minute - before.minute : null }
    })
  })
}

const clock = (hour) => `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`

export function draw(el, rows) {
  const days = [...d3.group(rows, (d) => d.day)].sort((a, b) => a[0] - b[0]), teams = [...new Set(rows.map((d) => d.team))], block = MATCH_MINUTES / 60
  const lane = 24, head = 34, tall = teams.length * lane, foot = 26
  const f = frame(el, { height: days.length * (head + tall + foot) + 8, margin: { top: 0, right: 8, bottom: 8, left: 46 } })
  // every day has its own panel, but one hour is equally long in all of them
  const spans = days.map(([, g]) => [Math.floor(d3.min(g, (d) => d.hour)), Math.ceil(d3.max(g, (d) => d.hour) + block)])
  const hour = f.w / d3.max(spans, ([a, b]) => b - a), wide = hour * block - 2, y = d3.scaleBand(teams, [0, tall])

  legend(f, [{ label: 'Plays on red', color: C.red }, { label: 'Plays on blue', color: C.blue }])
  days.forEach(([day, games], i) => {
    const [from, to] = spans[i], g = f.g.append('g').attr('transform', `translate(0,${i * (head + tall + foot) + head})`), x = (h) => (h - from) * hour
    g.append('text').attr('class', 'strong').attr('x', -44).attr('y', -12).style('font-size', '13px').text(`Day ${i + 1}, ${d3.utcFormat('%-d %B')(day * 864e5)}`)
    g.append('g').selectAll('rect').data(teams).join('rect').attr('y', (t) => y(t) + 1).attr('width', x(to)).attr('height', lane - 2).attr('fill', C.faint)
    g.append('g').selectAll('text').data(teams).join('text').attr('class', 'strong').attr('x', -10).attr('y', (t) => y(t) + lane / 2 + 4).attr('text-anchor', 'end').text((t) => t)
    const tick = g.append('g').selectAll('g').data(d3.range(from, to + 1)).join('g').attr('transform', (h) => `translate(${x(h)},0)`)
    tick.append('line').attr('y2', tall + 4).attr('stroke', C.axis).attr('stroke-width', 0.5)
    tick.append('text').attr('class', 'soft').attr('y', tall + 17).attr('text-anchor', (h) => (h === from + f.w / hour ? 'end' : 'middle')).text((h) => (hour < 60 && (h - from) % 2 ? '' : `${h}:00`))
    const marks = g.append('g').selectAll('rect').data(games).join('rect').attr('x', (d) => x(d.hour) + 1).attr('y', (d) => y(d.team) + 2).attr('width', wide).attr('height', lane - 4).attr('rx', 2).attr('fill', (d) => alliance(d.alliance))
    if (wide >= 12) g.append('g').style('pointer-events', 'none').selectAll('text').data(games).join('text').attr('x', (d) => x(d.hour) + 1 + wide / 2).attr('y', (d) => y(d.team) + lane / 2 + 4).attr('text-anchor', 'middle').style('font-size', '10px').style('fill', 'var(--on-dark)').text((d) => d.match)
    tip(marks, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Match', d.match], ['Time', clock(d.hour)], ['Alliance', d.alliance], ['Since its last match', d.rest === null ? 'first of the day' : `${Math.round(d.rest)} min`]] }))
  })
}

export function takeaway(rows) {
  const rests = rows.filter((d) => d.rest !== null), least = d3.min(rests, (d) => d.rest), tight = rests.filter((d) => d.rest === least), robots = new Set(tight.map((d) => d.team)).size
  return `The shortest turnaround is ${Math.round(least)} minutes from start to start. It happens ${tight.length === 1 ? 'once' : `${tight.length} times`}, to ${robots} of the ${new Set(rows.map((d) => d.team)).size} robots. The average is ${Math.round(d3.mean(rests, (d) => d.rest))} minutes, so plan pit visits around the blocks.`
}
