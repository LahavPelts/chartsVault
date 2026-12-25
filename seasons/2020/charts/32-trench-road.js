import { d3, tip, C, fmt } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-32',
  title: 'Where is everything on this field?',
  question: 'What are the important places on the 2020 field, how far apart are they, and how much were they used?',
  form: 'Labelled field plan',
  family: 'field',
  data: 'matches.csv',
  scope: 'Three district events of 2020 (one in Connecticut, two in Israel), 388 alliance scores from qualification matches',
  shape: '[{ n, place, x, y, value, text }] one row per numbered place; x and y in metres',
  read: 'The field from above. The numbers mark the places of the blue alliance; red has the same places, turned by half a circle. Blue shoots at the power port on the right and fetches power cells at its loading bay on the left. The lines below the field show the distance to the wall with the blue power port. The values at 1 to 4 are official averages for one alliance in one match; 5 and 6 are rules of the game.',
  adapt: 'Start here for your own strategy map. Change PLACES to the element names in season.json, and draw arrows or zones on f.g with f.X() and f.Y() in metres.',
}

const count = (r, pattern) => d3.sum(Object.keys(r).filter((k) => pattern.test(k)), (k) => r[k])
const share = (rows, test) => fmt.pct(mean(rows.map((r) => +test(r))))
const PLACES = [
  { key: 'blue_power_port', place: 'Power port', stat: (g) => fmt.one(mean(g.map((r) => count(r, /_cells_/)))), text: 'power cells scored here per match' },
  { key: 'blue_initiation_line', place: 'Initiation line', stat: (g) => fmt.one(mean(g.map((r) => r.auto_init_line_points / 5))),
    text: 'of 3 robots leave it in autonomous', up: 5.4 },
  { key: 'blue_generator_switch', place: 'Generator switch', stat: (g) => fmt.one(mean(g.map((r) => r.endgame))), text: 'points for hanging, parking and a level switch' },
  { key: 'blue_control_panel', place: 'Control panel', stat: (g) => share(g, (r) => r.control_panel_points > 0), text: 'of alliances got points for turning it' },
  { key: 'blue_trench_cell_2', place: 'Trench run', stat: () => '5', text: 'power cells wait here; opponents may not touch you' },
  { key: 'blue_loading_bay', place: 'Loading bay', stat: () => '14', text: 'power cells fit on its rack; human players hand them in' },
]
const DISTANCES = [['blue_initiation_line', 'Initiation line'], ['blue_control_panel', 'Control panel'], ['blue_loading_bay', 'Loading bay']]

export function prepare({ matches }, season) {
  const quals = matches.filter((r) => r.level === 'qm')
  return PLACES.map(({ key, place, stat, text, up }, i) => {
    const points = season.field.elements.filter((e) => e.key === key).flatMap((e) => (e.points ?? [[e.x + (e.w ?? 0) / 2, e.y + (e.h ?? 0) / 2]]))
    return { n: i + 1, place, x: d3.mean(points, (p) => p[0]), y: up ?? d3.mean(points, (p) => p[1]), value: stat(quals), text }
  })
}

export function draw(el, rows, { season }) {
  const f = field(el, season, { margin: { left: 14, right: 14, bottom: 82 }, maxHeight: 520 }), small = f.w < 500, r = small ? 9 : 12
  const wall = season.field.lengthM

  // measuring lines below the field, all from the wall with the blue power port
  const ruler = f.g.append('g').selectAll('g').data(DISTANCES.map(([key, name]) => ({ name, x: f.at(key).x }))).join('g')
    .attr('transform', (d, i) => `translate(0,${f.h + 20 + i * 22})`)
  ruler.append('path').attr('d', (d) => `M${f.X(d.x)},-5v10M${f.X(d.x)},0H${f.w}M${f.w},-5v10`).attr('stroke', C.ink2).attr('fill', 'none')
  ruler.append('rect').attr('x', f.w / 2 - 58).attr('y', -8).attr('width', 116).attr('height', 16).attr('fill', C.surface)
    .style('display', (d) => (f.X(d.x) > 130 ? 'none' : null))
  ruler.append('text').attr('text-anchor', (d) => (f.X(d.x) > 130 ? 'end' : 'middle')).attr('x', (d) => (f.X(d.x) > 130 ? f.X(d.x) - 6 : f.w / 2)).attr('y', 4)
    .text((d) => `${d.name}: ${fmt.one(wall - d.x)} m`)

  const mark = f.g.append('g').selectAll('g').data(rows).join('g')
    .attr('transform', (d) => `translate(${Math.max(r + 1, Math.min(f.w - r - 1, f.X(d.x)))},${Math.min(f.h - r - 1, f.Y(d.y))})`)
  mark.append('circle').attr('r', r).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  mark.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', small ? 4 : 5).style('font-size', small ? '11px' : '14px')
    .style('fill', C.surface).text((d) => d.n)
  tip(mark, (d) => ({ title: `${d.n}. ${d.place}`, rows: [[d.text, d.value]] }))

  const list = f.root.append('div').style('display', 'grid').style('grid-template-columns', `repeat(${small ? 1 : 2}, 1fr)`).style('gap', '9px 26px')
    .style('margin-top', '6px')
  const item = list.selectAll('div').data(rows).join('div').style('display', 'grid').style('grid-template-columns', '24px 44px 1fr').style('align-items', 'center')
    .style('gap', '0 8px')
  item.append('span').style('background', 'var(--ink)').style('color', 'var(--surface)').style('border-radius', '50%').style('width', '22px')
    .style('line-height', '22px').style('text-align', 'center').style('font-weight', 650).text((d) => d.n)
  item.append('span').style('font-size', '18px').style('font-weight', 650).style('text-align', 'right').text((d) => d.value)
  const words = item.append('span')
  words.append('b').style('font-weight', 650).style('display', 'block').text((d) => d.place)
  words.append('span').style('color', 'var(--ink-2)').text((d) => d.text)
}

export function takeaway(rows, season) {
  const at = (name) => rows.find((d) => d.place === name), away = (d) => fmt.one(season.field.lengthM - d.x)
  return `Autonomous starts only ${away(at('Initiation line'))} m from the goal, but new power cells come in at the other end, ${away(at('Loading bay'))} m away. A robot that fetches there crosses the whole field each time. An alliance scores ${at('Power port').value} power cells in a match.`
}
