import { d3, frame, rampLegend, seq, inkOn, tip, fmt, roomFor } from '../../../lib/vault.js'

export const meta = {
  id: '2025-36',
  title: 'Which abilities come together in one robot?',
  question: 'Which jobs does one robot often do together, and is that more than chance?',
  form: 'Set intersection matrix',
  family: 'flow',
  data: 'pit_1676.csv',
  scope: 'FIRST Championship 2025, all eight divisions, the 130 robots whose teams answered every question',
  shape: '[{ a, b, both, robots, share, chance }] one row per pair of abilities; a and b are the same for one ability alone; plus one row for all of them together',
  read: 'The steps along the edge show how many robots have one ability. Every other square shows how many have both the ability on its left and the one below it. Two common abilities meet often even if they have nothing to do with each other: that share is written as chance (on a phone, tap the square). A pair well above chance really goes together. Teams wrote these answers themselves before the event, so they are claims and not results, and teams with better robots may answer more often. Processor and net are the two goals for algae (rubber balls); a deep climb is hanging from the low cage.',
  adapt: 'Write each ability as a yes or no test in ABILITIES. Works for pit answers and for anything scouts saw at least once.',
}

const ABILITIES = {
  'Coral on level 4': (r) => /l4/.test(r.coral_levels),
  'Deep climb': (r) => r.endgame === 'deep_cage',
  'Algae in processor': (r) => /processor/.test(r.algae_scoring),
  'Algae in net': (r) => /net/.test(r.algae_scoring),
  'Coral from the floor': (r) => /floor/.test(r.coral_intake),
}
const ASKED = ['coral_levels', 'endgame', 'algae_scoring', 'coral_intake']
const ALL = 'All of them'

export function prepare({ pit_1676 }) {
  const robots = pit_1676.filter((r) => !r.suspect && ASKED.every((c) => r[c] !== null))
  const count = (...names) => robots.filter((r) => names.every((n) => ABILITIES[n](r))).length, rate = (n) => count(n) / robots.length
  // chance: the share that would have both if the two abilities were spread over the robots independently
  const row = (a, b, both) => ({ a, b, both, robots: robots.length, share: both / robots.length, chance: a === b ? null : rate(a) * rate(b) })
  const names = d3.sort(Object.keys(ABILITIES), (n) => -count(n))
  return [...names.flatMap((a, i) => names.slice(0, i + 1).map((b) => row(a, b, count(a, b)))), row(ALL, ALL, count(...names))]
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, all = rows.find((d) => d.a === ALL), cells = rows.filter((d) => d.a !== ALL), names = [...new Set(cells.map((d) => d.a))]
  const f = frame(el, { height: wide ? 430 : 350, margin: { top: 6, left: wide ? roomFor(names, { size: 13 }) : 82, right: 2, bottom: 40 } })
  const x = d3.scaleBand(names, [0, f.w]).paddingInner(0.03), y = d3.scaleBand(names, [0, f.h]).paddingInner(0.04), paint = seq([0, 1])
  const alone = (d) => d.a === d.b, mx = (d) => x(d.b) + x.bandwidth() / 2, my = (d) => y(d.a) + y.bandwidth() / 2
  // long names break at the space nearest the middle
  const wrap = (s, name, middle) => {
    const words = name.split(' '), cut = Math.ceil(words.length / 2), lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean)
    s.selectAll('tspan').data(lines).join('tspan').attr('x', s.attr('x')).attr('dy', (l, i) => (i ? 13 : middle ? 4 - (lines.length - 1) * 6.5 : 0)).text((l) => l)
  }

  rampLegend(f, paint, { label: wide ? 'Robots with both abilities' : 'Have both', format: fmt.pct })
  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect').attr('x', (d) => x(d.b)).attr('y', (d) => y(d.a)).attr('width', x.bandwidth())
    .attr('height', y.bandwidth()).attr('rx', 3).attr('fill', (d) => paint(d.share))
  const text = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(cells).join('g').attr('transform', (d) => `translate(${mx(d)},${my(d)})`)
  text.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', (d) => (wide ? -1 : 6))
    .style('font-size', wide ? '17px' : '14px').style('fill', (d) => inkOn(paint(d.share))).text((d) => fmt.pct(d.share))
  if (wide) text.append('text').attr('text-anchor', 'middle').attr('y', 16).style('fill', (d) => inkOn(paint(d.share)))
    .text((d) => (alone(d) ? 'have it' : `chance ${fmt.pct(d.chance)}`))
  f.g.append('g').selectAll('text').data(names).join('text').attr('x', -10).attr('y', (n) => y(n) + y.bandwidth() / 2).attr('text-anchor', 'end')
    .style('font-size', wide ? '13px' : '11px')
    .each(function (n) { wrap(d3.select(this), n, true) })
  f.g.append('g').selectAll('text').data(names).join('text').attr('x', (n) => x(n) + x.bandwidth() / 2).attr('y', f.h + 17)
    .attr('text-anchor', 'middle').each(function (n) { wrap(d3.select(this), n, false) })

  const note = f.g.append('g').attr('transform', `translate(${x(names[3]) - (wide ? 40 : 34)},${wide ? 40 : 26})`)
  note.append('text').attr('class', 'strong').style('font-size', wide ? '34px' : '22px').text(fmt.pct(all.share))
  note.append('text').attr('y', 20).text(`say they can do all ${names.length}:`)
  note.append('text').attr('y', 36).text(`${all.both} of ${all.robots} robots`)
  tip(marks, (d) => ({ title: alone(d) ? d.a : `${d.a} and ${d.b.toLowerCase()}`,
    rows: [['Robots', `${d.both} of ${d.robots}`], ['Share', fmt.pct(d.share)], ...(alone(d) ? [] : [['Expected by chance', fmt.pct(d.chance)]])] }))
}

export function takeaway(rows) {
  const pairs = rows.filter((d) => d.a !== d.b), close = d3.greatest(pairs, (d) => d.share - d.chance), common = d3.greatest(pairs, (d) => d.both), all = rows.find((d) => d.a === ALL)
  const both = (d) => `${d.b.toLowerCase()} and ${d.a.toLowerCase()}`, first = `The pair that belongs together most is ${both(close)}: ${fmt.pct(close.share)} of ${close.robots} robots claim both, against ${fmt.pct(close.chance)} by chance.`
  const second = common === close ? '' : ` The most common pair is ${both(common)} (${fmt.pct(common.share)}), but chance alone would give ${fmt.pct(common.chance)}.`
  return `${first}${second} ${fmt.pct(all.share)} claim everything.`
}
