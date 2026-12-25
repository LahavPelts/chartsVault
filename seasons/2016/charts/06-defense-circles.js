import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { countBy, groupBy, sortBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-06',
  title: 'Which defenses do robots choose?',
  question: 'When a defense is on the field, how often does an alliance try to cross it?',
  form: 'Proportional circles',
  family: 'comparison',
  data: ['cycles_citrus1678.csv', 'scouting_citrus1678.csv'],
  scope: 'Four events in 2016, 8,408 scouted crossing tries',
  shape: '[{ defense, group, value, tries, onField }] one row per defense',
  read: 'The AREA of a circle, not its width, shows how many times an alliance tries to cross that defense in one match. The Low Bar is always there. For each other place on the field, one of the two defenses in a column is chosen, so compare up and down. Counted by people watching.',
  adapt: 'Good for a few amounts of very different size. Always use scaleSqrt, so that twice the number gives twice the area.',
}

// one defense from each pair is on the field
const PAIRS = {
  'Always there': ['low_bar'],
  'Pair A': ['portcullis', 'cheval_de_frise'],
  'Pair B': ['moat', 'ramparts'],
  'Pair C': ['sally_port', 'drawbridge'],
  'Pair D': ['rough_terrain', 'rock_wall'],
}

export function prepare({ cycles_citrus1678, scouting_citrus1678 }) {
  const alliances = uniqueBy(scouting_citrus1678, (r) => [r.event, r.match, r.alliance].join())
  const onField = countBy(alliances.flatMap((r) => ['low_bar', r.defense_2, r.defense_3, r.defense_4, r.defense_5]), (d) => d)
  const tries = countBy(cycles_citrus1678, 'defense'), names = new Map(cycles_citrus1678.map((r) => [r.defense, r.defense_name]))
  const row = (k, group) => ({ defense: names.get(k), group, value: tries[k] / onField[k], tries: tries[k], onField: onField[k] })
  return Object.entries(PAIRS).flatMap(([group, keys]) => sortBy(keys.map((k) => row(k, group)), 'value', 'desc'))
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500, groups = [...new Set(rows.map((d) => d.group))]
  const f = frame(el, { height: wide ? 372 : 270, margin: { top: 26, left: 0, right: 0, bottom: 4 } })
  const x = d3.scaleBand(groups, [0, f.w]).paddingInner(0.07), cell = f.h / 2, size = 34
  const radius = d3.scaleSqrt([0, d3.max(rows, (d) => d.value)], [0, Math.min(x.bandwidth(), cell - size) / 2 - (wide ? 5 : 2)])

  legend(f, [{ label: 'area = crossing tries by one alliance in one match', color: C.s1, shape: 'dot' }])
  const columns = f.g.append('g').selectAll('g').data(groups).join('g').attr('transform', (d) => `translate(${x(d)},0)`)
  columns.append('rect').attr('width', x.bandwidth()).attr('height', f.h).attr('rx', 4).attr('fill', C.faint)
  columns.append('text').attr('class', 'soft').attr('x', x.bandwidth() / 2).attr('y', -9).attr('text-anchor', 'middle').style('font-size', wide ? null : '10px').text((d) => d)

  const marks = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => {
    const mates = rows.filter((r) => r.group === d.group)
    return `translate(${x(d.group) + x.bandwidth() / 2},${mates.length === 1 ? f.h / 2 : cell * (mates.indexOf(d) + 0.5)})`
  })
  marks.append('circle').attr('cy', -size / 2 + 3).attr('r', (d) => radius(d.value)).attr('fill', C.s1)
  marks.append('text').attr('class', 'strong').attr('y', -size / 2 + 8).attr('text-anchor', 'middle')
    .style('font-size', wide ? '14px' : '11px').style('fill', 'var(--on-light)').text((d) => fmt.one(d.value))
  marks.each(function (d) {   // long names take two lines
    const words = d.defense.split(' '), lines = wide || words.length === 1 ? [d.defense] : [words.slice(0, -1).join(' '), words.at(-1)]
    d3.select(this).selectAll('.name').data(lines).join('text').attr('class', 'name').attr('text-anchor', 'middle')
      .attr('y', (t, i) => Math.max(radius(d.value) + 1, 12) + i * 12).style('font-size', wide ? '12px' : '10px').text((t) => t)
  })
  tip(marks, (d) => ({ title: d.defense, rows: [['Tries per match', fmt.two(d.value)], ['All tries', fmt.int(d.tries)], ['Times on the field', fmt.int(d.onField)]] }))
}

export function takeaway(rows) {
  const first = d3.greatest(rows, (d) => d.value), pairs = [...groupBy(rows, 'group').values()].filter((g) => g.length === 2)
  const [more, less] = d3.least(pairs, (g) => d3.mean(g, (d) => d.value))
  return `${first.defense} is tried most: ${fmt.one(first.value)} times a match when it is on the field. Few choose ${more.group}: the ${more.defense} is tried ${fmt.one(more.value)} times and the ${less.defense} ${fmt.one(less.value)}. Damaging four of the five defenses is enough for the bonus, so an alliance can skip one.`
}
