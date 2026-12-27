import { d3, frame, tip, C, fmt, inkOn } from '../../../lib/vault.js'
import { groupBy, sortBy, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-05',
  title: 'Who is left when we ask for everything?',
  question: 'Which robots pass every test on our wish list, and which test is the hardest?',
  form: 'Filter cascade',
  family: 'ranking',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2024, all 75 robots, qualification matches, scouted by people',
  shape: '[{ team, name, passed, values: { ... } }] one row per robot; passed = number of tests in a row it survived',
  read: 'Every small block is a robot. Each line adds one more test. Robots that fail it turn grey and are gone on the next line, so the last line is the short list. A late test looks easier than it is, because many robots are already gone. Numbers are averages per match.',
  adapt: 'Write your own wish list in TESTS, the most important test first.',
}

const EVENT = '2024new'
const TESTS = [
  { label: 'Climbs in 7 of 10 matches', short: 'Climb rate', test: (v) => v.climb >= 0.7, show: (v) => fmt.pct(v.climb) },
  { label: 'Scores 3 speaker notes', short: 'Speaker notes', test: (v) => v.speaker >= 3, show: (v) => fmt.one(v.speaker) },
  { label: 'Scores 3 amp notes or passes 3', short: 'Amp notes, passes', test: (v) => v.amp >= 3 || v.passes >= 3, show: (v) => `${fmt.one(v.amp)}, ${fmt.one(v.passes)}` },
  { label: 'Scores 2 notes in auto', short: 'Auto notes', test: (v) => v.auto >= 2, show: (v) => fmt.one(v.auto) },
]

export function prepare({ scouting_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const rows = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), 'team')].map(([team, g]) => {
    const avg = (value) => mean(g.map(value))
    const values = { climb: avg((r) => +(r.endgame === 'climbed')), speaker: avg((r) => r.tele_speaker_made), amp: avg((r) => r.tele_amp_made), passes: avg((r) => r.passes), auto: avg((r) => r.auto_speaker_made + r.auto_amp_made) }
    const fail = TESTS.findIndex((t) => !t.test(values))
    return { team, name: names.get(team), passed: fail < 0 ? TESTS.length : fail, values }
  })
  return sortBy(rows, (d) => d.passed + d.values.speaker / 100, 'desc')
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) > 560, left = wide ? 196 : 4, W = (el.clientWidth || 720) - left - (wide ? 8 : 4)
  const gap = 3, perRow = wide ? 15 : 10, w = (W + gap) / perRow - gap, h = 19, title = wide ? 0 : 22
  let y = 0
  const steps = [{ label: `All ${rows.length} robots`, test: -1 }, ...TESTS.map((t, i) => ({ label: t.label, test: i }))].map(({ label, test }) => {
    const robots = rows.filter((d) => d.passed >= test), left = robots.filter((d) => d.passed > test).length
    const s = { label, test, robots, left, y }
    y += title + Math.ceil(robots.length / perRow) * (h + gap) + 24
    return s
  })
  const f = frame(el, { height: y - 12, margin: { top: 4, left: 0, right: 0, bottom: 0 } })

  const step = f.g.append('g').selectAll('g').data(steps).join('g').attr('transform', (s) => `translate(0,${s.y})`)
  step.filter((s) => s.test >= 0).append('line').attr('x1', 4).attr('x2', f.w).attr('y1', -12).attr('y2', -12).attr('stroke', C.grid)
  step.append('text').attr('class', 'strong').attr('x', 4).attr('y', 14).style('font-size', '12px').text((s) => s.label)
  step.filter((s) => s.test >= 0).append('text').attr('class', 'strong').attr('x', wide ? 4 : f.w - 4).attr('text-anchor', wide ? 'start' : 'end').attr('y', wide ? 38 : 15).style('font-size', '18px').text((s) => `${s.left} left`)
  const chip = step.append('g').attr('transform', `translate(${left},${title})`).selectAll('g')
    .data((s) => s.robots.map((d) => ({ ...d, step: s, stays: d.passed > s.test }))).join('g').attr('transform', (d, i) => `translate(${(i % perRow) * (w + gap)},${Math.floor(i / perRow) * (h + gap)})`)
  chip.append('rect').attr('width', w).attr('height', h).attr('rx', 3).attr('fill', (d) => (d.stays ? (d.step.test === TESTS.length - 1 ? C.s2 : C.s1) : C.faint))
  chip.filter((d) => d.stays && d.step.test >= 0).append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', w / 2).attr('y', 13.5).style('fill', (d) => inkOn(d.step.test === TESTS.length - 1 ? C.s2 : C.s1)).text((d) => d.team)
  tip(chip, (d) => (d.stays
    ? { title: `${d.team} ${d.name}`, rows: TESTS.map((t) => [t.short, t.show(d.values)]) }
    : { title: 'Leaves the list here', rows: [[TESTS[d.step.test].short, TESTS[d.step.test].show(d.values)]] }), { focus: false })
}

export function takeaway(rows) {
  const final = rows.filter((d) => d.passed === TESTS.length)
  const hardest = d3.greatest(TESTS.map(({ label, test }) => ({ label, fail: rows.filter((d) => !test(d.values)).length })), (d) => d.fail)
  const best = final.length ? ` ${final[0].team} scores the most speaker notes of them: ${fmt.one(final[0].values.speaker)} a match.` : ''
  return `Only ${final.length} of ${rows.length} robots pass all ${TESTS.length} tests. The hardest single test is "${hardest.label.toLowerCase()}": ${hardest.fail} of all ${rows.length} would fail it.${best}`
}
