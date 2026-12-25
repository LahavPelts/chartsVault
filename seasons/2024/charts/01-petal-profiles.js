import { d3, frame, tip, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'
import { mean, percentRanks } from '../../../lib/stats.js'

export const meta = {
  id: '2024-01',
  title: 'What does a winning alliance look like?',
  question: 'Which jobs did each robot of the last four alliances do well, and did partners fill each other’s gaps?',
  form: 'Petal glyphs',
  family: 'comparison',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2024, the three starting robots of the last four playoff alliances, averages from their qualification matches, scouted by people',
  shape: '[{ alliance, team, name, petals: [{ skill, value, share }] }] one row per robot',
  read: 'One flower is one robot, one petal is one job, always in the same place. A long petal means better at that job than most of the 75 robots in the division. Reaching the outer ring means best of all, the inner ring means exactly in the middle.',
  adapt: 'List next season’s jobs in SKILLS, five or six at most, and put the robots you want to compare in ALLIANCES.',
}

const EVENT = '2024new'
const ALLIANCES = { 'Winners': [1323, 254, 294], 'Finalists': [2910, 3478, 6919], 'Third place': [359, 2974, 3937], 'Fourth place': [4607, 6443, 3015] }
const SKILLS = {
  'Auto': { value: (r) => r.auto_speaker_made + r.auto_amp_made, unit: ' notes' },
  'Speaker': { value: (r) => r.tele_speaker_made, unit: ' notes' },
  'Amp': { value: (r) => r.tele_amp_made, unit: ' notes' },
  'Passing': { value: (r) => r.passes, unit: ' passes' },
  'Climbing': { value: (r) => 100 * (r.endgame === 'climbed'), unit: '% of matches' },
}

export function prepare({ scouting_wildstang, teams }) {
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), 'team')]
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const skills = Object.entries(SKILLS).map(([skill, { value, unit }]) => {
    const averages = robots.map(([, g]) => mean(g.map(value))), shares = percentRanks(averages)
    return { skill, unit, of: new Map(robots.map(([team], i) => [team, { value: averages[i], share: shares[i] }])) }
  })
  return Object.entries(ALLIANCES).flatMap(([alliance, list]) => list.map((team) => ({
    alliance, team, name: names.get(team), petals: skills.map(({ skill, unit, of }) => ({ skill, unit, ...of.get(team) })),
  })))
}

export function draw(el, rows) {
  const skills = rows[0].petals.map((p) => p.skill), color = cat(skills), groups = [...groupBy(rows, 'alliance')]
  const perRow = (el.clientWidth || 720) < 560 ? 1 : 2, lines = Math.ceil(groups.length / perRow), R = 46, KEY = 150, LINE = 2 * R + 62
  const f = frame(el, { height: KEY + lines * LINE, margin: { top: 0, right: 0, bottom: 0, left: 0 } })
  const angle = (i) => (360 / skills.length) * i, tipOf = (i, r) => [r * Math.sin(angle(i) * Math.PI / 180), -r * Math.cos(angle(i) * Math.PI / 180)]
  // every petal is equally wide, so only its length speaks
  const petal = (length) => `M0,0C${-R * 0.3},${-length * 0.4} ${-R * 0.26},${-length} 0,${-length}C${R * 0.26},${-length} ${R * 0.3},${-length * 0.4} 0,0Z`
  const flower = (g, petals) => {
    for (const r of [1, 0.5]) g.append('circle').attr('r', R * r).attr('fill', r === 1 ? C.faint : 'none').attr('stroke', C.axis).attr('stroke-width', 0.75)
    return g.append('g').selectAll('path').data(petals).join('path').attr('d', (p) => petal(R * p.share)).attr('transform', (p, i) => `rotate(${angle(i)})`)
      .attr('fill', (p) => color(p.skill)).attr('stroke', C.surface).attr('stroke-width', 1)
  }

  const key = f.g.append('g').attr('transform', `translate(${Math.min(f.w * 0.3, 150)},${KEY / 2 - 4})`)
  flower(key, skills.map((skill) => ({ skill, share: 1 })))
  key.append('g').selectAll('text').data(skills).join('text').attr('class', 'strong')
    .attr('x', (s, i) => tipOf(i, R + 7)[0]).attr('y', (s, i) => tipOf(i, R + 9)[1] + 4)
    .attr('text-anchor', (s, i) => { const x = tipOf(i, 1)[0]; return Math.abs(x) < 0.1 ? 'middle' : x > 0 ? 'start' : 'end' }).text((s) => s)
  const notes = f.g.append('g').attr('transform', `translate(${Math.min(f.w * 0.3, 150) + R + 74},${KEY / 2 - 18})`)
  notes.selectAll('text').data(f.w < 560 ? ['Outer ring: best', 'Inner ring: middle'] : ['Outer ring: the best robot of the division at this job', 'Inner ring: better than half of the robots', 'Short petal: most robots do more of it']).join('text')
    .attr('class', 'soft').attr('y', (d, i) => i * 18).text((d) => d)

  const width = f.w / perRow, cell = Math.min(width / 3, 112)
  const block = f.g.append('g').selectAll('g').data(groups).join('g')
    .attr('transform', (d, i) => `translate(${(i % perRow) * width + (width - 3 * cell) / 2},${KEY + Math.floor(i / perRow) * LINE})`)
  block.append('line').attr('x1', 4).attr('x2', 3 * cell - 4).attr('y1', 20).attr('y2', 20).attr('stroke', C.axis)
  block.append('text').attr('class', 'strong').attr('x', 4).attr('y', 13).style('font-size', '13px').text(([alliance]) => alliance)
  block.each(function ([, robots]) {
    robots.forEach((d, i) => {
      const g = d3.select(this).append('g').attr('transform', `translate(${(i + 0.5) * cell},${R + 28})`)
      tip(flower(g, d.petals), (p) => ({ title: `${d.team} ${d.name}`, rows: [[p.skill, fmt.one(p.value) + p.unit, color(p.skill)], ['Better than', `${fmt.pct(p.share)} of robots`]] }))
      g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', R + 16).text(d.team)
    })
  })
}

export function takeaway(rows) {
  const first = rows.filter((d) => d.alliance === rows[0].alliance), skills = rows[0].petals.map((p) => p.skill)
  const covered = skills.filter((s, i) => first.some((d) => d.petals[i].share >= 0.75))
  const complete = (list) => list.filter((d) => d.petals.every((p) => p.share >= 0.5)).length, rest = rows.filter((d) => !first.includes(d))
  const part = (n, of) => (n === of ? `all ${of}` : `${n} of ${of}`)
  return `Above the middle in every job: ${part(complete(first), first.length)} winning robots, but only ${complete(rest)} of the ${rest.length} robots in the other alliances. The winners also had a robot in the best quarter for ${part(covered.length, skills.length)} jobs.`
}
