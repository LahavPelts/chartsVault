import { d3, panel, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-40',
  title: 'Is this robot ready for the playoffs?',
  question: 'How often does this robot do the four jobs that a playoff alliance needs?',
  form: 'Progress rings',
  family: 'cards',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: the 8 robots with the most scouted points, 65 qualification matches',
  shape: '[{ team, points, matches, jobs: [{ job, done, of, rate, event, unit }] }] one row per robot, best first; event is the same rate for all robots',
  read: 'Each ring fills up as the robot does the job more often: a full ring means every time. The small line across the ring is the rate of all robots at the event together. The numbers under the ring show how many shots or matches are behind it. Everything was counted by scouts.',
  adapt: 'List four yes or no jobs of the new game in JOBS as [name, times done, times tried, word]. More than four rings are hard to compare.',
}

const ROBOTS = 8, BIG = 10
const JOBS = [
  ['Auto shots scored', (r) => r.auto_cells, (r) => r.auto_cells + r.auto_missed_bottom + r.auto_missed_high, 'shots'],
  ['Teleop shots scored', (r) => r.tele_cells, (r) => r.tele_cells + r.tele_missed_bottom + r.tele_missed_high, 'shots'],
  [`${BIG} or more power cells`, (r) => +(r.cells >= BIG), () => 1, 'matches'],
  ['Hangs at the end', (r) => r.climbed, () => 1, 'matches'],
]

export function prepare({ scouting_6328_chezy2021 }) {
  const rate = (g, done, tried) => sum(g.map(done)) / sum(g.map(tried))
  const robots = [...groupBy(scouting_6328_chezy2021, 'team')].map(([team, g]) => ({ team, points: mean(g.map((r) => r.robot_points)), matches: g.length,
    jobs: JOBS.map(([job, done, tried, unit]) => ({ job, done: sum(g.map(done)), of: sum(g.map(tried)), rate: rate(g, done, tried),
      event: rate(scouting_6328_chezy2021, done, tried), unit })) }))
  return top(robots, ROBOTS, 'points')
}

const lower = (text) => text[0].toLowerCase() + text.slice(1)
function verdict(d) {
  const good = d.jobs.filter((j) => j.rate >= j.event), open = d.jobs.filter((j) => j.rate < j.event), strong = d3.greatest(d.jobs, (j) => j.rate - j.event)
  if (!open.length) return `Ready: better than the event average in all ${d.jobs.length} jobs, most clearly in “${lower(strong.job)}”.`
  return `Better than the event average in ${good.length} of ${d.jobs.length} jobs. Ask the team about “${open.map((j) => lower(j.job)).join('” and “')}” before the playoffs.`
}

export function draw(el, rows) {
  const state = memory(el, { team: rows[0].team }), d = rows.find((r) => r.team === state.team), place = rows.indexOf(d) + 1, root = panel(el)
  const card = root.append('div').style('border', '1px solid var(--axis)').style('border-radius', '8px').style('padding', '18px 20px 20px')
  const head = card.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('justify-content', 'space-between').style('align-items', 'center')
    .style('gap', '8px 16px')
  const who = head.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('align-items', 'baseline').style('gap', '0 12px')
  who.append('span').style('font-size', '34px').style('font-weight', 700).style('line-height', 1.1).text(d.team)
  who.append('span').style('color', 'var(--ink-2)').style('font-size', '14px').text(`${fmt.one(d.points)} points a match, ${fmt.nth(place)} at the event`)
  choose({ head: head.append('div') }, { label: 'Robot', options: rows.map((r) => r.team).sort((a, b) => a - b), value: d.team }, (v) => { state.team = v; draw(el, rows) })
  card.append('div').style('font-size', '15px').style('margin', '8px 0 16px').text(verdict(d))

  const size = 140, outer = size / 2 - 5, inner = outer - 15, turn = 2 * Math.PI
  const arc = (from, to, a = inner, b = outer) => d3.arc().cornerRadius(a === inner ? 4 : 0)({ innerRadius: a, outerRadius: b, startAngle: from * turn,
    endAngle: to * turn })
  const tile = card.append('div').style('display', 'grid').style('grid-template-columns', 'repeat(auto-fit, minmax(130px, 1fr))').style('gap', '18px 10px')
    .selectAll('div').data(d.jobs).join('div').style('text-align', 'center')
  const ring = tile.append('svg').attr('viewBox', `${-size / 2} ${-size / 2} ${size} ${size}`).style('width', '100%').style('max-width', `${size}px`)
    .style('margin', '0 auto')
  ring.append('path').attr('d', arc(0, 1)).attr('fill', C.grid)
  ring.append('path').attr('d', (j) => arc(0, j.rate)).attr('fill', C.s1)
  ring.append('path').attr('d', (j) => arc(j.event - 0.005, j.event + 0.005, inner - 4, outer + 4)).attr('fill', C.ink).attr('stroke', C.surface)
  ring.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 10).style('font-size', '28px').text((j) => fmt.pct(j.rate))
  tile.append('div').style('font-size', '14px').style('font-weight', 650).style('margin-top', '6px').text((j) => j.job)
  tile.append('div').style('color', 'var(--ink-2)').text((j) => `${j.done} of ${j.of} ${j.unit}`)
  tip(ring, (j) => ({ title: j.job, rows: [[`Team ${d.team}`, fmt.pct(j.rate), C.s1], ['Event average', fmt.pct(j.event), C.ink],
    ['Counted', `${j.done} of ${j.of} ${j.unit}`]] }))
  const key = card.append('div').attr('class', 'vc-legend').style('color', 'var(--ink-2)').style('justify-content', 'center').style('margin-top', '18px')
  for (const [color, words] of [[C.s1, 'This robot'], [C.ink, 'Event average']]) {
    const item = key.append('span')
    item.append('i').style('--k', color).style('width', color === C.ink ? '3px' : null).style('height', color === C.ink ? '15px' : null)
    item.append('em').style('font-style', 'normal').text(words)
  }
}

export function takeaway(rows) {
  const d = rows[0], best = d3.greatest(d.jobs, (j) => j.rate), [low] = d3.sort(d.jobs, (j) => j.rate)
  return `${d.team} is the top scorer with ${fmt.one(d.points)} points a match. Its strongest ring is “${lower(best.job)}” at ${fmt.pct(best.rate)}. Even its lowest, “${lower(low.job)}”, is ${fmt.pct(low.rate)}, while the event average there is ${fmt.pct(low.event)}.`
}
