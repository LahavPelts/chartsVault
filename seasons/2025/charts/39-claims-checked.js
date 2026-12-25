import { d3, frame, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2025-39',
  title: 'Do robots do what teams say?',
  question: 'Of the robots that claimed an ability in the pit, how many showed it in a match?',
  form: 'Claim check plot',
  family: 'quality',
  data: ['pit_wildstang.csv', 'scouting_wildstang.csv'],
  scope: 'Northern Lights regional 2025 (week 1), 49 robots with a pit interview and about 9 scouted matches each',
  shape: '[{ ability, kept, unseen, surprise, neither, rate, matches }] one row per ability, counted in robots, most reliable claim first',
  read: 'Every small block is one robot. Scouts asked each team in the pit what its robot can do, then watched the qualification matches. A claim that was never seen is not a lie: the robot may have been repaired, or its partners needed something else. Climbs come from the official results, everything else from scouts, who miss some pieces. This was a week 1 event, so some robots may not have been finished yet.',
  adapt: 'Give each ability in ABILITIES the pit column with the claim and a test that says whether one match shows it.',
}

const ABILITIES = {
  'Coral on level 4': { claim: 'scores_l4', seen: (r) => r.auto_coral_l4 + r.tele_coral_l4 > 0 },
  'Coral on level 1': { claim: 'scores_l1', seen: (r) => r.auto_coral_l1 + r.tele_coral_l1 > 0 },
  'Algae in processor': { claim: 'scores_processor', seen: (r) => r.auto_algae_processor + r.tele_algae_processor > 0 },
  'Algae in net': { claim: 'scores_net', seen: (r) => r.auto_algae_net + r.tele_algae_net > 0 },
  'Deep climb': { claim: 'climbs_deep', seen: (r) => r.official_endgame === 'deep' },
}
const PARTS = [['kept', 'Claimed and seen', C.s1], ['unseen', 'Claimed, never seen', C.s2], ['surprise', 'Not claimed, but seen', C.s3]]

export function prepare({ pit_wildstang, scouting_wildstang }) {
  const matches = groupBy(scouting_wildstang, 'team'), robots = pit_wildstang.filter((r) => matches.has(r.team))
  return Object.entries(ABILITIES).map(([ability, { claim, seen }]) => {
    const count = (claimed, shown) => robots.filter((r) => !!r[claim] === claimed && matches.get(r.team).some(seen) === shown).length
    const kept = count(true, true), unseen = count(true, false)
    return { ability, kept, unseen, surprise: count(false, true), neither: count(false, false), rate: kept / (kept + unseen), matches: median(robots.map((r) => matches.get(r.team).length)) }
  }).sort((a, b) => b.rate - a.rate)
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, line = 68, f = frame(el, { height: rows.length * line + 26, margin: { top: 22, left: wide ? roomFor(rows.map((d) => d.ability), { size: 13, pad: 28 }) : 4, right: wide ? 76 : 46, bottom: 0 } })
  const gap = wide ? 16 : 8, most = d3.max(rows, (d) => d.kept + d.unseen + d.surprise), step = Math.min(22, (f.w - 2 * gap) / most), size = step - (wide ? 3 : 1.5)

  legend(f, PARTS.map(([, label, color]) => ({ label, color })), { title: 'Robots' })
  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * line})`)
  row.append('line').attr('x1', -f.margin.left).attr('x2', f.w + f.margin.right).attr('y1', line - 14).attr('y2', line - 14).attr('stroke', C.grid)
  const name = row.append('text').attr('class', 'strong').text((d) => d.ability)
  if (wide) name.attr('x', -14).attr('y', 28).attr('text-anchor', 'end').style('font-size', '13px')
  else name.attr('y', 2).style('font-size', '12px')
  row.append('text').attr('class', 'strong').attr('x', f.w + f.margin.right - 4).attr('y', 29).attr('text-anchor', 'end')
    .style('font-size', wide ? '20px' : '15px').text((d) => fmt.pct(d.rate))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + f.margin.right - 4).attr('y', -9).attr('text-anchor', 'end').text('Claims seen')

  const top = wide ? 14 : 20
  const part = row.selectAll('g').data((d) => {
    let at = 0
    return PARTS.map(([key, label, color]) => { const p = { d, key, label, color, n: d[key], at }; at += p.n * step + (p.n ? gap : 0); return p }).filter((p) => p.n)
  }).join('g').attr('transform', (p) => `translate(${p.at},${top})`)
  part.selectAll('rect').data((p) => d3.range(p.n).map(() => p.color)).join('rect').attr('x', (c, i) => i * step).attr('width', size)
    .attr('height', wide ? 18 : 12).attr('rx', 2).attr('fill', (c) => c)
  if (wide) part.append('text').attr('class', 'soft').attr('y', -4).text((p) => p.n)
  tip(part, (p) => ({ title: p.d.ability, rows: [...PARTS.map(([key, label, color]) => [label, p.d[key], color]), ['Neither', p.d.neither]] }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), claims = d3.sum(rows, (d) => d.kept + d.unseen), kept = d3.sum(rows, (d) => d.kept), low = (d) => d.ability.toLowerCase()
  return `${fmt.pct(kept / claims)} of all claims were seen in a match. The claim to trust most is ${low(first)}, seen for ${first.kept} of ${first.kept + first.unseen} robots; ${low(last)} was seen for only ${last.kept} of ${last.kept + last.unseen}, so watch for it before you count on it.`
}
