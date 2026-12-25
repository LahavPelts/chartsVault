import { d3, frame, rampLegend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2025-31',
  title: 'Which branches of the reef get used?',
  question: 'Where on the reef does coral hang at the end of a match, branch by branch and level by level?',
  form: 'Reef branch wheel',
  family: 'field',
  data: ['reef_branches_wildstang.csv', 'official_breakdowns_wildstang.csv'],
  scope: 'Northern Lights regional 2025 (week 1), both alliances in all 96 matches, official data',
  shape: '[{ branch, level, side, filled, auto, alliances, share }] one row per branch and level',
  read: 'The reef is a six-sided rack for coral (plastic pipes), seen here from above. It has 12 branches, A to L, and each one can hold a coral on level 2, 3 and 4. The outer ring is the top level, L4. The number is the percent of alliances that had a coral there at the end. The bottom edge faces the alliance’s own drivers, so far edges are harder for them to see. Red and blue are turned so that both look the same.',
  adapt: 'Any goal made of repeating places around a centre works. Change BRANCHES and LEVELS; prepare() only counts.',
}

const BRANCHES = [...'ABCDEFGHIJKL'], LEVELS = [2, 3, 4]    // inner ring to outer ring
const SIDES = { near: 'AB', 'near right': 'CD', 'far right': 'EF', far: 'GH', 'far left': 'IJ', 'near left': 'KL' }

export function prepare({ reef_branches_wildstang, official_breakdowns_wildstang }) {
  const alliances = official_breakdowns_wildstang.length
  return LEVELS.flatMap((level) => BRANCHES.map((branch) => {
    const here = reef_branches_wildstang.filter((r) => r.level === level && r.branch === branch), filled = d3.sum(here, (r) => r.at_end)
    return { branch, level, side: Object.keys(SIDES).find((s) => SIDES[s].includes(branch)), filled, auto: d3.sum(here, (r) => r.after_auto), alliances, share: filled / alliances }
  }))
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, W = el.clientWidth || 720, R = Math.min(225, (W - 40) / 2), hole = 0.3
  const reach = R * Math.cos(Math.PI / 6)
  const f = frame(el, { height: reach * 2 + 96, margin: { top: 46, bottom: 50, left: 0, right: 0 } }), cx = f.w / 2, cy = f.h / 2, paint = seq([0, 0.7]), size = wide ? 13 : 11

  // a point on the hexagon: side 0 is at the bottom, sides run counter-clockwise, t goes from -1 to 1 along the edge, r is the share of the radius
  const point = (side, t, r) => {
    const a = (side * Math.PI) / 3, out = reach * r, along = (t * R * r) / 2
    return [cx + out * Math.sin(a) + along * Math.cos(a), cy + out * Math.cos(a) - along * Math.sin(a)]
  }
  const ring = (level) => { const i = LEVELS.indexOf(level), size = (1 - hole) / LEVELS.length; return [hole + i * size, hole + (i + 1) * size] }
  const place = (d) => { const i = BRANCHES.indexOf(d.branch); return { side: i >> 1, from: (i % 2) - 1, to: i % 2 } }
  const cell = (d) => { const { side, from, to } = place(d), [r0, r1] = ring(d.level); return `M${[point(side, from, r0), point(side, to, r0), point(side, to, r1), point(side, from, r1)].join('L')}Z` }
  const middle = (d) => { const { side, from, to } = place(d), [r0, r1] = ring(d.level); return point(side, (from + to) / 2, (r0 + r1) / 2) }

  rampLegend(f, paint, { label: 'Alliances with a coral there at the end', format: fmt.pct })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', cell).attr('fill', (d) => paint(d.share)).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('x', (d) => middle(d)[0]).attr('y', (d) => middle(d)[1] + 4)
    .attr('text-anchor', 'middle')
    .style('font-size', (d) => `${d.level === LEVELS[0] ? 11 : size}px`).style('fill', (d) => inkOn(paint(d.share))).text((d) => Math.round(d.share * 100))
  f.g.append('g').selectAll('text').data(BRANCHES).join('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '13px')
    .attr('x', (b, i) => point(i >> 1, i % 2 ? 0.5 : -0.5, 1.07)[0]).attr('y', (b, i) => point(i >> 1, i % 2 ? 0.5 : -0.5, 1.07)[1] + 5).text((b) => b)
  // level names run up the spoke between the bottom edge and its left neighbour
  const tag = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(LEVELS).join('g').attr('transform', (l) => `translate(${point(0, -1, d3.mean(ring(l)))})`)
  tag.append('rect').attr('x', wide ? -11 : -12).attr('y', -8).attr('width', wide ? 22 : 18).attr('height', 16).attr('rx', 4).attr('fill', C.surface)
  tag.append('text').attr('class', 'strong').attr('x', wide ? 0 : -3).attr('y', 4).attr('text-anchor', 'middle').text((l) => `L${l}`)
  f.g.append('text').attr('class', 'soft').attr('x', cx).attr('y', cy + 4).attr('text-anchor', 'middle').text('% of alliances')

  f.g.append('text').attr('class', 'soft').attr('x', cx).attr('y', -34).attr('text-anchor', 'middle').text('Far side, towards the middle of the field')
  f.g.append('text').attr('class', 'strong').attr('x', cx).attr('y', f.h + 40).attr('text-anchor', 'middle').text('▲ Own drivers stand here')
  if (wide) {
    const sides = f.g.append('g').selectAll('text').data([['Cage side', 0, 'start'], ['Processor side', f.w, 'end']]).join('text')
    sides.attr('class', 'soft').attr('x', (d) => d[1]).attr('y', cy + 4).attr('text-anchor', (d) => d[2]).text((d) => d[0])
  }
  tip(marks, (d) => ({ title: `Branch ${d.branch}, level ${d.level}`, rows: [['Side of the reef', d.side], ['Filled at the end', `${d.filled} of ${d.alliances}`], ['Filled in auto', d.auto]] }))
}

export function takeaway(rows) {
  const top = d3.max(rows, (d) => d.level), per = (side, level) => d3.mean(rows.filter((d) => d.side === side && d.level === level), (d) => d.share)
  const best = d3.greatest(rows, (d) => d.share), low = d3.min(rows, (d) => d.level)
  return `Branch ${best.branch} on level ${best.level} is the favourite, filled by ${fmt.pct(best.share)} of alliances. On L${top} the side near the drivers beats the far side ${fmt.pct(per('near', top))} to ${fmt.pct(per('far', top))}; on L${low} the far side is almost never used (${fmt.pct(per('far', low))}).`
}
