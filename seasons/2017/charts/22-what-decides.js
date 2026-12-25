import { d3, frame, rampLegend, diverge, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2017-22',
  title: 'What decides a match?',
  question: 'Which yes or no questions best tell winners from losers?',
  form: 'Decision tree',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Four events in 2017 (Los Angeles, Carson, two in Israel), qualification matches without ties, official scores',
  shape: '[{ id, parent, side, alliances, rate, skill, question }] one row per box, the first row is the start',
  read: 'Start at the left and answer each question about one alliance against its opponent. The number is how many of those alliances won, and a thicker path means more alliances. The computer tried every possible question and kept the one that separates winners from losers best. Each match counts twice, once for each alliance.',
  adapt: 'List next season’s scoring actions in SKILLS. Raise DEPTH for more questions, but keep MIN_LEAF high or the tree learns luck.',
}

const DEPTH = 3
const MIN_LEAF = 40       // no box with fewer alliances than this
const MIN_GAIN = 0.01     // stop when a question barely helps
const ROTORS = { 0: 0, 1: 1, 3: 2, 7: 3, 13: 4 }
const SKILLS = {
  rotors: (m) => ROTORS[m.gears],
  climbs: (m) => m.takeoff_points / 50,
  fuel: (m) => m.kpa,
}

const ask = (skill, at) => (at === 1 ? `More ${skill}?` : at > 1 ? `${at}+ more ${skill}?` : at === 0 ? `Same or more ${skill}?` : `Less than ${1 - at} ${skill} behind?`)
const impurity = (a) => { const p = mean(a.map((r) => r.won)); return 2 * p * (1 - p) }   // Gini: 0 when all won or all lost

function bestSplit(all) {
  const tries = Object.keys(SKILLS).flatMap((skill) => [...new Set(all.map((r) => r[skill]))].map((at) => {
    const yes = all.filter((r) => r[skill] >= at), no = all.filter((r) => r[skill] < at)
    return { skill, at, yes, no, gain: Math.min(yes.length, no.length) < MIN_LEAF ? 0 : impurity(all) - (yes.length * impurity(yes) + no.length * impurity(no)) / all.length }
  }))
  return d3.greatest(tries, (d) => d.gain)
}

export function prepare({ matches }) {
  const sides = [...groupBy(matches.filter((m) => m.level === 'qm' && m.result !== 'T'), (m) => m.event + m.match).values()]
    .flatMap(([a, b]) => [[a, b], [b, a]]).map(([us, them]) => ({ won: +(us.result === 'W'), ...Object.fromEntries(Object.entries(SKILLS).map(([s, value]) => [s, value(us) - value(them)])) }))
  const rows = []
  const grow = (all, depth, id, parent, side) => {
    const split = depth < DEPTH ? bestSplit(all) : null, go = split?.gain >= MIN_GAIN
    rows.push({ id, parent, side, alliances: all.length, rate: mean(all.map((r) => r.won)), skill: go ? split.skill : null, question: go ? ask(split.skill, split.at) : null })
    if (go) { grow(split.yes, depth + 1, id + 'y', id, 'yes'); grow(split.no, depth + 1, id + 'n', id, 'no') }
  }
  grow(sides, 0, 'start', null, null)
  return rows
}

export function draw(el, rows) {
  const root = d3.stratify().id((d) => d.id).parentId((d) => d.parent)(rows), small = el.clientWidth < 560
  const boxW = small ? 54 : 84, boxH = small ? 38 : 44
  const f = frame(el, { height: root.leaves().length * 64 + 20, margin: { top: 10, right: boxW / 2 + 2, bottom: 10, left: boxW / 2 + 2 } })
  d3.tree().size([f.h, f.w]).separation(() => 1)(root)
  const color = diverge([0, 0.5, 1]), widest = d3.scaleLinear([0, root.data.alliances], [1.5, small ? 12 : 22])

  rampLegend(f, color, { label: 'Matches won', format: fmt.pct })
  const link = f.g.append('g').selectAll('g').data(root.links()).join('g')
  link.append('path').attr('d', (d) => d3.linkHorizontal()({ source: [d.source.y + boxW / 2, d.source.x], target: [d.target.y - boxW / 2, d.target.x] }))
    .attr('fill', 'none').attr('stroke', C.grid).attr('stroke-width', (d) => widest(d.target.data.alliances))
  link.append('text').attr('class', 'soft halo').attr('x', (d) => d.target.y - boxW / 2 - 6).attr('y', (d) => d.target.x + 4).attr('text-anchor', 'end').text((d) => d.target.data.side)

  const box = f.g.append('g').selectAll('g').data(root.descendants()).join('g').attr('transform', (d) => `translate(${d.y},${d.x})`), fill = (d) => color(d.data.rate)
  box.append('rect').attr('x', -boxW / 2).attr('y', -boxH / 2).attr('width', boxW).attr('height', boxH).attr('rx', 4).attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 2)
  box.append('text').attr('text-anchor', 'middle').attr('y', 1).attr('class', 'strong').style('font-size', small ? '14px' : '17px').style('fill', (d) => inkOn(fill(d))).text((d) => fmt.pct(d.data.rate))
  box.append('text').attr('text-anchor', 'middle').attr('y', 14).style('font-size', small ? '10px' : '11px').style('fill', (d) => inkOn(fill(d))).text((d) => (small ? d.data.alliances : `of ${d.data.alliances}`))
  const words = box.filter((d) => d.data.question).append('text').attr('class', 'strong halo').attr('text-anchor', (d) => (d.depth ? 'middle' : 'start'))
  words.selectAll('tspan').data((d) => (small ? d.data.question.split(/ (?=\S+$)/) : [d.data.question]).map((t) => ({ t, x: d.depth ? 0 : -boxW / 2 }))).join('tspan').attr('x', (d) => d.x).attr('dy', (d, i) => (i ? 13 : boxH / 2 + 15)).text((d) => d.t)
  tip(box, ({ data: d }) => ({ title: d.question ?? 'No useful question left', rows: [['Alliances here', d.alliances], ['Won', fmt.pct(d.rate)]] }))
}

export function takeaway(rows) {
  const [start] = rows, best = d3.greatest(rows, (d) => d.rate), worst = d3.least(rows, (d) => d.rate), unused = Object.keys(SKILLS).filter((s) => !rows.some((d) => d.skill === s))
  return `The best first question is about ${start.skill}. Following the answers splits alliances into groups that won ${fmt.pct(worst.rate)} to ${fmt.pct(best.rate)} of their matches.${unused.length ? ` The tree never needed to ask about ${unused.join(' or ')}.` : ''}`
}
