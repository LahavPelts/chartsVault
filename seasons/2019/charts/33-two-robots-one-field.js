import { d3, panel, legend, choose, memory, tip, C, fmt, inkOn } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'
import { field } from '../../../lib/field.js'

export const meta = {
  id: '2019-33',
  title: 'Where do two robots differ on the field?',
  question: 'Do these two robots score in the same places, or would they fit well together?',
  form: 'Two-robot half fields',
  family: 'field',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, 90 qualification matches, all 60 robots to choose from',
  shape: '[{ team, matches, place, piece, value }] one row per robot, place and piece',
  read: 'The same half of the field is drawn twice, once for each robot. A bigger circle means more pieces placed there per match. Circles in different places mean the two robots do not get in each other’s way. The three rocket levels are really above each other; here they are drawn side by side in front of the rocket. We do not know which of the two rockets was used, so both are counted at the top one. Counted by scouts, who miss some cargo. Pick any two robots from the lists.',
  adapt: 'Put next season’s scoring places in SPOTS: a position in metres and the columns that count there.',
}

const START = [120, 5413]
const PIECES = { hatch: { name: 'Hatch panels', color: C.s1 }, cargo: { name: 'Cargo', color: C.s2 } }
const at = (place, column, hatch, cargo, extra) => ({ place, column, hatch, cargo, ...extra })
const SPOTS = [   // [x, y] in metres for each piece
  at('Cargo ship', 'ship', [4.95, 4.12], [6.79, 4.12]),
  at('Rocket, low', 'rocket_low', [5.32, 7.12], [6.27, 7.12], { label: 'Low' }),
  at('Rocket, middle', 'rocket_mid', [5.32, 6.32], [6.27, 6.32], { label: 'Middle' }),
  at('Rocket, high', 'rocket_high', [5.32, 5.52], [6.27, 5.52], { label: 'High' }),
]

export function prepare({ scouting_4611_ohcl }) {
  const seen = scouting_4611_ohcl.filter((r) => r.showed_up)
  return d3.sort(groupBy(seen, 'team'), ([team]) => team).flatMap(([team, g]) => SPOTS.flatMap((s) => Object.keys(PIECES).map((piece) => {
    const [structure, level] = s.column.split('_'), column = [structure, piece, level].filter(Boolean).join('_')
    return { team, matches: g.length, place: s.place, piece, value: mean(g.map((r) => r['ss_' + column] + r['tele_' + column])) }
  })))
}

export function draw(el, rows, { season }) {
  const picked = memory(el, { teams: START }), teams = [...new Set(rows.map((d) => d.team))]
  const root = panel(el), beside = el.clientWidth >= 560, width = beside ? Math.floor((el.clientWidth - 24) / 2) : el.clientWidth
  legend({ head: root.append('div').attr('class', 'vc-head') }, Object.values(PIECES).map((p) => ({ label: `${p.name} per match`, color: p.color, shape: 'dot' })))
  const boxes = root.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('gap', '18px 24px')

  picked.teams.forEach((team, i) => {
    const f = field(boxes.append('div').style('width', width + 'px').node(), season, { half: 'blue', width, margin: { left: 2, right: 2 } })
    choose(f, { label: i ? 'Robot B' : 'Robot A', options: teams, value: team }, (v) => { picked.teams[i] = v; draw(el, rows, { season }) })
    const r = d3.scaleSqrt([0, d3.max(rows, (d) => d.value)], [0, 0.78 * f.k])
    const circles = rows.filter((d) => d.team === team).map((d) => ({ ...d, spot: SPOTS.find((s) => s.place === d.place) }))
    const x = (d) => f.X(d.spot[d.piece][0]), y = (d) => f.Y(d.spot[d.piece][1])

    f.g.append('g').selectAll('text').data(SPOTS.filter((s) => s.label)).join('text').attr('class', 'soft').attr('text-anchor', 'end').attr('x', f.X(4.6))
      .attr('y', (s) => f.Y(s.hatch[1]) + 4).text((s) => s.label)
    f.g.append('g').selectAll('text').data([['Rocket', 4.3, 7.76], ['Cargo ship', 6.79, 3.05], ['HAB', 1.22, 4.05]]).join('text').attr('class', 'strong')
      .attr('text-anchor', 'middle')
      .attr('x', (d) => f.X(d[1])).attr('y', (d) => f.Y(d[2]) + 4).text((d) => d[0])
    f.g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', f.X(5.8)).attr('y', f.Y(0.95)).text('Counted at the top rocket')

    const marks = f.g.append('g').selectAll('circle').data(circles).join('circle').attr('cx', x).attr('cy', y)
      .attr('r', (d) => (d.value ? Math.max(4, r(d.value)) : 2.5)).attr('fill', (d) => (d.value ? PIECES[d.piece].color : C.muted)).attr('stroke', C.surface)
      .attr('stroke-width', 1.5)
    f.g.append('g').style('pointer-events', 'none').selectAll('text').data(circles.filter((d) => r(d.value) > 11)).join('text').attr('class', 'strong')
      .attr('text-anchor', 'middle')
      .attr('x', x).attr('y', (d) => y(d) + 4).style('fill', (d) => inkOn(PIECES[d.piece].color)).text((d) => fmt.one(d.value))
    tip(marks, (d) => ({ title: `Team ${d.team}: ${d.place.toLowerCase()}`,
        rows: [[`${PIECES[d.piece].name} per match`, fmt.one(d.value), PIECES[d.piece].color], ['Matches scouted', d.matches]] }))
  })
}

export function takeaway(rows) {
  const [a, b] = START.map((team) => {
    const mine = rows.filter((d) => d.team === team), all = d3.sum(mine, (d) => d.value)
    return { team, all, ship: d3.sum(mine.filter((d) => d.place === 'Cargo ship'), (d) => d.value) / all }
  })
  return `${a.team} and ${b.team} both place about ${fmt.int(a.all)}${fmt.int(a.all) === fmt.int(b.all) ? '' : ` and ${fmt.int(b.all)}`} pieces a match, but in different places: ${a.team} puts ${fmt.pct(a.ship)} on the cargo ship and ${b.team} puts ${fmt.pct(1 - b.ship)} in the rockets.`
}
