import { d3, frame, xAxis, yAxis, rampLegend, seq, inkOn, nearest, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2025-17',
  title: 'How safe is a lead after auto?',
  question: 'How often does the alliance that leads after the first 15 seconds win, in low-scoring and in high-scoring matches?',
  form: 'Win-probability contours',
  family: 'relationship',
  data: 'season_matches.csv',
  scope: 'All 17,800 matches of 2025 with two scores above zero',
  shape: '[{ lead, level, win, n }] one row per point of a grid',
  read: 'Read it like a map with height lines. Along a line, the chance to win is the same. Go right for a bigger lead after auto, go up for matches where both alliances score more. Each value is a weighted share of real matches with a similar lead and level. The empty corner has too few matches. Official scores.',
  adapt: 'Any lead at any moment works, such as the lead before the endgame. SMOOTH sets how far away a match still counts.',
}

const LINES = [0.6, 0.7, 0.8, 0.9, 0.95]
const LEAD = d3.range(0, 36), LEVEL = d3.range(40, 181, 5)
const SMOOTH = { lead: 2.5, level: 15 }
const ENOUGH = 25   // grid points with fewer matches nearby stay empty

export function prepare({ season_matches }) {
  // every match counts twice, once from each side, so a lead of 0 is exactly 50%
  const sides = season_matches.filter((m) => m.red > 0 && m.blue > 0).flatMap((m) => {
    const lead = m.red_auto - m.blue_auto, level = (m.red + m.blue) / 2, win = m.red > m.blue ? 1 : m.red < m.blue ? 0 : 0.5
    return [{ lead, level, win }, { lead: -lead, level, win: 1 - win }]
  })
  return LEVEL.flatMap((level) => {
    const near = sides.filter((m) => Math.abs(m.level - level) < 3 * SMOOTH.level).map((m) => ({ ...m, w: Math.exp(-0.5 * ((m.level - level) / SMOOTH.level) ** 2) }))
    return LEAD.map((lead) => {
      let n = 0, won = 0
      for (const m of near) { const w = m.w * Math.exp(-0.5 * ((m.lead - lead) / SMOOTH.lead) ** 2); n += w; won += w * m.win }
      return { lead, level, win: won / n, n }
    })
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26 } }), nx = LEAD.length, ny = LEVEL.length
  const x = d3.scaleLinear([LEAD[0], LEAD.at(-1)], [0, f.w]), y = d3.scaleLinear([LEVEL[0], LEVEL.at(-1)], [f.h, 0]), color = seq([0.55, 1])   // steps of 5%, so every line is also the edge of a colour
  xAxis(f, x, { label: 'Lead after auto (points)' })
  yAxis(f, y, { label: 'Average score of the two alliances', grid: false })
  rampLegend(f, { domain: () => [0.5, 1], range: color.range }, { label: 'Leader wins', format: fmt.pct })

  // paint only where there are enough matches: one edge point per level
  const row = (j) => rows.slice(j * nx, (j + 1) * nx), edge = LEVEL.map((level, j) => [x(row(j).findLast((d) => d.n >= ENOUGH)?.lead ?? 0), y(level)])
  f.defs.append('clipPath').attr('id', 'known-2025-17').append('path').attr('d', `M0,${f.h}L${edge.map((p) => p.join(',')).join('L')}L0,0Z`)
  const toPlot = d3.geoTransform({ point(i, j) { this.stream.point(x((i - 0.5) * (LEAD[1] - LEAD[0]) + LEAD[0]), y((j - 0.5) * (LEVEL[1] - LEVEL[0]) + LEVEL[0])) } })
  const shape = d3.geoPath(toPlot), contour = d3.contours().size([nx, ny]), values = rows.map((d) => d.win)
  const map = f.g.append('g').attr('clip-path', 'url(#known-2025-17)')
  map.append('rect').attr('width', f.w).attr('height', f.h).attr('fill', color(0.5))
  map.selectAll('path').data(contour.thresholds(color.thresholds())(values)).join('path').attr('d', shape).attr('fill', (c) => color(c.value + 1e-6))
  map.append('g').attr('fill', 'none').selectAll('path').data(contour.thresholds(LINES)(values)).join('path').attr('d', shape)
    .attr('stroke', (c) => inkOn(color(c.value + 0.01))).attr('stroke-width', (c) => (c.value === 0.8 ? 2.5 : 1.2))

  // each line is named near the top of the map
  const cross = (j, level) => {
    const r = row(j), i = r.findIndex((d) => d.win >= level)
    return i > 0 && r[i].n >= ENOUGH ? r[i - 1].lead + (level - r[i - 1].win) / (r[i].win - r[i - 1].win) : null
  }
  const names = LINES.map((level) => { const j = d3.range(ny - 3, -1, -1).find((q) => cross(q, level) !== null); return { level, j, at: cross(j, level) } })
  f.g.append('g').selectAll('text').data(names).join('text').attr('class', (d) => (d.level === 0.8 ? 'halo strong' : 'halo')).attr('x', (d) => x(d.at))
    .attr('y', (d) => y(LEVEL[d.j]) + 4).attr('text-anchor', 'middle').text((d) => fmt.pct(d.level))
  nearest(f, rows.filter((d) => d.n >= ENOUGH), { x: (d) => x(d.lead), y: (d) => y(d.level), r: 3 }, (d) => ({
    title: `${d.lead} points ahead after auto`,
    rows: [['Average score', fmt.int(d.level)], ['Leader wins', fmt.pct(d.win)], ['Matches nearby', `about ${fmt.int(d.n)}`]],
  }))
}

export function takeaway(rows) {
  const at = (lead, level) => rows.find((d) => d.lead === lead && d.level === level).win
  const need = (level) => rows.find((d) => d.level === level && d.win >= 0.8).lead
  return `The alliance that is 10 points ahead after auto wins about ${fmt.pct(at(10, 60))} of matches where alliances average 60 points, but ${fmt.pct(at(10, 160))} where they average 160. To win 8 times out of 10 you need a lead of about ${need(60)} points at the lower level and ${need(160)} at the higher one.`
}
