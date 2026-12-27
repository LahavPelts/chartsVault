import { d3, frame, bar, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2016-30',
  title: 'Which defenses stop robots?',
  question: 'At which of the nine defenses does a crossing attempt fail most often?',
  form: 'Outer works diagram',
  family: 'field',
  data: 'cycles_citrus1678.csv',
  scope: 'Four 2016 events (three California regionals and Hopper division), every scouted crossing attempt',
  shape: '[{ key, defense, tries, stopped, rate, low, high }] one row per defense, hardest first',
  read: 'Each picture is one defense a robot could meet on the way to the castle. The bar is the share of attempts that failed, and the thin line is the range we can be 95% sure of: it is long when few robots tried. Scouts counted the attempts. Drivers choose the defenses their robot is good at, so a defense may be harder than its bar says.',
  adapt: 'Works for any set of obstacles or game actions with tries and failures. Draw one small picture per thing in PICTURES, in a box 64 wide and 40 high.',
}

// line drawings in a 64 x 40 box standing on the floor at y = 40; "solid" parts are filled
const PICTURES = {
  low_bar: { line: 'M8,40V13H56V40', solid: 'M12,13h7v20h-7zM21,13h7v20h-7zM30,13h7v20h-7zM39,13h7v20h-7zM48,13h5v20h-5z' },
  portcullis: { line: 'M8,40V3H56V40M15,3V28M24,3V28M32,3V28M40,3V28M49,3V28M8,12H56M8,21H56', solid: 'M12,27h6l-3,7zM21,27h6l-3,7zM29,27h6l-3,7zM37,27h6l-3,7zM46,27h6l-3,7z' },
  cheval_de_frise: { line: 'M5,24L17,33M20,33L32,24M35,24L47,33M50,33L62,24', solid: 'M11,29l5,11h-10zM26,29l5,11h-10zM41,29l5,11h-10zM56,29l5,11h-10z' },
  moat: { line: '', solid: 'M2,40L12,24H20L26,35H38L44,24H52L62,40Z' },
  ramparts: { line: '', solid: 'M4,40V34L30,18V40ZM34,40V18L60,34V40Z' },
  drawbridge: { line: 'M10,40V4M10,6L44,17M12,40L46,16', solid: 'M7,3h6v37h-6zM12,37L45,14l3,4L15,40z' },
  sally_port: { line: 'M12,40V4H52V40', solid: 'M12,5L34,11V40H12ZM52,4h3v36h-3z' },
  rock_wall: { line: '', solid: 'M8,30h15v9h-15zM25,30h15v9h-15zM42,30h14v9h-14zM15,20h16v9h-16zM33,20h16v9h-16z' },
  rough_terrain: { line: '', solid: 'M3,32h9v8h-9zM13,25h9v15h-9zM23,34h9v6h-9zM33,28h9v12h-9zM43,22h9v18h-9zM53,33h9v7h-9z' },
}

export function prepare({ cycles_citrus1678 }) {
  return sortBy([...groupBy(cycles_citrus1678, 'defense')].map(([key, g]) => {
    const stopped = g.filter((r) => !r.success).length
    return { key, defense: g[0].defense_name, tries: g.length, stopped, ...rateInterval(stopped, g.length) }
  }), 'rate', 'desc')
}

export function draw(el, rows) {
  const step = 55, f = frame(el, { height: rows.length * step + 32, margin: { top: 28, right: 46, bottom: 4, left: 82 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.high)], [0, f.w]), most = rows[0].rate
  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * step})`)

  f.g.append('text').attr('class', 'soft').attr('y', -10).text('Share of attempts that failed, with 95% range')
  const picture = g.append('g').attr('transform', 'translate(-78,3)')
  picture.append('path').attr('d', 'M0,40.5H64').attr('stroke', C.axis)
  picture.append('path').attr('d', (d) => PICTURES[d.key].solid).attr('fill', C.muted).attr('stroke', C.ink2).attr('stroke-linejoin', 'round')
  picture.append('path').attr('d', (d) => PICTURES[d.key].line).attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')

  g.append('text').attr('class', 'strong').attr('y', 17).style('font-size', '12px').text((d) => d.defense)
  g.append('text').attr('class', 'soft').attr('x', f.w + 40).attr('y', 17).attr('text-anchor', 'end').text((d) => `${fmt.int(d.tries)} tries`)
  g.append('path').attr('d', (d) => bar(0, 24, x(d.rate), 15, 'right')).attr('fill', (d) => (d.rate === most ? C.s2 : C.s1))
  cased(g.append('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.high)).attr('y1', 31.5).attr('y2', 31.5).attr('stroke', C.ink).attr('stroke-width', 1.5))
  g.append('text').attr('class', 'strong').attr('x', (d) => x(d.high) + 7).attr('y', 36).style('font-size', '12px').text((d) => fmt.pct(d.rate))
  g.append('rect').attr('x', -80).attr('width', f.w + 122).attr('height', step - 5).attr('fill', 'transparent')
  tip(g, (d) => ({ title: d.defense, rows: [['Stopped', fmt.pct1(d.rate)], ['95% range', `${fmt.pct(d.low)} to ${fmt.pct(d.high)}`], ['Failed attempts', fmt.int(d.stopped)], ['All attempts', fmt.int(d.tries)]] }))
}

export function takeaway(rows) {
  const [hard, second] = rows, easy = rows[rows.length - 1], all = d3.sum(rows, (d) => d.stopped) / d3.sum(rows, (d) => d.tries)
  return `The ${hard.defense} stopped ${fmt.pct(hard.rate)} of attempts, ahead of the ${second.defense} at ${fmt.pct(second.rate)}. Over all defenses ${fmt.pct(all)} failed, and the ${easy.defense} stopped only ${fmt.pct(easy.rate)}.`
}
