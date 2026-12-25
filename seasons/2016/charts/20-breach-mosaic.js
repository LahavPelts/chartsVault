import { d3, frame, yAxis, legend, tip, C, inkOn, textWidth, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2016-20',
  title: 'Does a breach help you win?',
  question: 'How often do alliances win without a breach, with a breach, and with a breach and a capture?',
  form: 'Mosaic plot',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Central Valley, Sacramento and Silicon Valley Regionals 2016, 248 qualification matches',
  shape: '[{ group, result, count, share, groupCount, groupShare }] one row per group and result',
  read: 'A breach means damaging four of the five defenses. A capture means weakening the tower and ending with all three robots there. A wide column is a group with many alliances, and the height of each block is the share that won, tied or lost. So the area of a block is its number of alliances.',
  adapt: 'Works for any two yes/no or small lists: starting side and result, climb and result. Name the groups in GROUPS.',
}

const EVENTS = ['2016cama', '2016cada', '2016casj']
const GROUPS = {   // first match wins; a capture without a breach never happened here
  'No breach': (m) => !m.rp1 && !m.rp2,
  'Breach only': (m) => m.rp1 && !m.rp2,
  'Breach and capture': (m) => m.rp1 && m.rp2,
}
const RESULTS = { Lost: ['L', C.faint], Tied: ['T', C.s4], Won: ['W', C.s1] }   // from top to bottom

export function prepare({ matches }) {
  const played = matches.filter((m) => EVENTS.includes(m.event) && m.level === 'qm' && Object.values(GROUPS).some((test) => test(m)))
  return Object.entries(GROUPS).flatMap(([group, test]) => {
    const g = played.filter(test)
    return Object.entries(RESULTS).map(([result, [code]]) => {
      const count = g.filter((m) => m.result === code).length
      return { group, result, count, share: count / g.length, groupCount: g.length, groupShare: g.length / played.length }
    })
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 46, left: 44, right: 4, bottom: 10 } })
  const gap = 4, groups = [...d3.group(rows, (d) => d.group).values()], y = d3.scaleLinear([0, 1], [f.h, 0])
  const usable = f.w - gap * (groups.length - 1), color = (d) => RESULTS[d.result][1]
  legend(f, Object.entries(RESULTS).reverse().map(([label, [, fill]]) => ({ label, color: fill })))
  let left = 0
  const blocks = groups.flatMap((g) => {
    const x = left, w = g[0].groupShare * usable
    left += w + gap
    let below = 0
    return [...g].reverse().map((d) => { const b = { ...d, x, w, top: y(below + d.share), h: f.h * d.share }; below += d.share; return b })
  }).filter((b) => b.count)

  yAxis(f, y, { format: fmt.pct, ticks: 5, grid: false })
  const marks = f.g.append('g').selectAll('rect').data(blocks).join('rect').attr('x', (b) => b.x).attr('width', (b) => b.w)
    .attr('y', (b) => b.top + 1).attr('height', (b) => Math.max(1, b.h - 2)).attr('fill', color)
  tip(marks, (b) => ({ title: b.group, rows: [[b.result, `${b.count} of ${b.groupCount}`, color(b)], ['Share', fmt.pct(b.share)], ['Share of all alliances', fmt.pct(b.groupShare)]] }))

  const label = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(blocks.filter((b) => b.h > 24 && b.w > 24)).join('g')
    .attr('transform', (b) => `translate(${b.x + b.w / 2},${b.top + b.h / 2})`)
  const line = (dy, size, weight, text) => label.append('text').attr('text-anchor', 'middle').attr('y', dy).style('font-size', size).style('font-weight', weight)
    .style('fill', (b) => inkOn(color(b))).text(text)
  const big = (b) => b.h > 34 && b.w > 40
  line((b) => (big(b) ? 1 : 4), (b) => (big(b) ? '20px' : '11px'), 650, (b) => fmt.pct(b.share))
  line(17, '12px', 400, (b) => (big(b) ? `${b.result.toLowerCase()}${b.w > 90 ? ` (${b.count})` : ''}` : ''))

  // a heading that is wider than its thin column hangs to the left instead
  const heads = f.g.append('g').selectAll('g').data(groups.map((g) => blocks.find((b) => b.group === g[0].group))).join('g')
    .attr('transform', (b) => `translate(${textWidth(b.group, 12, 650) > b.w ? b.x + b.w : b.x},0)`).attr('text-anchor', (b) => (textWidth(b.group, 12, 650) > b.w ? 'end' : 'start'))
  heads.append('text').attr('class', 'strong').attr('y', -24).style('font-size', '12px').text((b) => b.group)
  heads.append('text').attr('class', 'soft').attr('y', -9).text((b) => `${b.groupCount}${b.w > 90 ? ' alliances' : ''}`)
}

export function takeaway(rows) {
  const won = rows.filter((d) => d.result === 'Won'), [none, breach, both] = won
  return `Alliances with only a breach won ${fmt.pct(breach.share)} of their matches, against ${fmt.pct(none.share)} without one. Adding a capture was rare, ${both.groupCount} of ${d3.sum(won, (d) => d.groupCount)} alliances, but those won ${fmt.pct(both.share)} of the time.`
}
