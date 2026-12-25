import { d3, frame, legend, tip, alliance, C } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-12',
  title: 'Where did every boulder of the final go?',
  question: 'How many boulders did each alliance score in the world final, when, and in which goal?',
  form: 'Unit chart',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Einstein final 2016, all 3 matches',
  shape: '[{ match, alliance, score, goal, boulders }] one row per match, alliance and goal',
  read: 'Every small circle is one boulder that was scored, from official results. Full rows have five. Red and blue are the two alliances. Auto is the first 15 seconds, when robots drive themselves; after that people drive them.',
  adapt: 'Best when there are fewer than about 200 things to count. List next season’s goals in GOALS and choose any event and level.',
}

const EVENT = '2016cmp'
const LEVEL = 'f'
const GOALS = {
  'High goal in auto': ['auto_high_boulders'],
  'High goal with drivers': ['teleop_high_boulders'],
  'Low goal, any time': ['auto_low_boulders', 'teleop_low_boulders'],
}

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === LEVEL && m.boulders !== null)
  return played.flatMap((m) => Object.entries(GOALS).map(([goal, columns]) => ({ match: `Final ${m.num}`, alliance: m.alliance, score: m.score, goal, boulders: d3.sum(columns, (c) => m[c]) })))
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500, per = wide ? 5 : 3, step = wide ? 20 : 14, r = step / 2 - 1.5, block = per * step, middle = wide ? 14 : 6
  let y = 44
  const zones = Object.keys(GOALS).map((goal) => {   // each band is as tall as its longest stack
    const most = d3.max(rows.filter((d) => d.goal === goal), (d) => d.boulders), zone = { goal, top: y + 22 }
    y = zone.top + Math.max(1, Math.ceil(most / per)) * step + 14
    return zone
  })
  const f = frame(el, { height: y + 44, margin: { top: 4, left: 0, right: 0, bottom: 0 } })
  const x = d3.scaleBand([...new Set(rows.map((d) => d.match))], [0, f.w]).paddingInner(0.04), top = (d) => zones.find((z) => z.goal === d.goal).top
  const left = (d) => x(d.match) + x.bandwidth() / 2 + (d.alliance === 'red' ? -block - middle / 2 : middle / 2)

  legend(f, ['red', 'blue'].map((a) => ({ label: `${a} alliance`, color: alliance(a), shape: 'dot' })))
  for (const z of zones) {
    f.g.append('line').attr('x2', f.w).attr('y1', z.top - 22).attr('y2', z.top - 22).attr('stroke', C.grid)
    f.g.append('text').attr('class', 'soft').attr('y', z.top - 8).text(z.goal)
  }
  const centre = ([match]) => x(match) + x.bandwidth() / 2, score = (g, a) => g.find((d) => d.alliance === a).score
  const heads = f.g.append('g').selectAll('text').data(groupBy(rows, 'match')).join('text').attr('text-anchor', 'middle').attr('x', centre).attr('y', 12)
  heads.append('tspan').style('font-weight', 650).style('font-size', '13px').text(([m]) => m)
  heads.append('tspan').attr('x', centre).attr('dy', 16).style('fill', C.ink2).text(([, g]) => `${score(g, 'red')} to ${score(g, 'blue')}${wide ? ' points' : ''}`)

  f.g.append('line').attr('x2', f.w).attr('y1', y).attr('y2', y).attr('stroke', C.axis)
  const totals = [...groupBy(rows, (d) => d.match + d.alliance).values()].map((g) => ({ ...g[0], total: d3.sum(g, (d) => d.boulders) }))
  f.g.append('g').selectAll('text').data(totals).join('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '13px')
    .attr('x', (d) => left(d) + block / 2).attr('y', y + 32).text((d) => d.total)
  f.g.append('text').attr('class', 'soft').attr('y', y + 14).text('All scored boulders')

  const units = rows.flatMap((d) => d3.range(d.boulders).map((i) => ({ ...d, i })))
  const marks = f.g.append('g').selectAll('circle').data(units).join('circle')
    .attr('cx', (d) => left(d) + ((d.i % per) + 0.5) * step).attr('cy', (d) => top(d) + (Math.floor(d.i / per) + 0.5) * step)
    .attr('r', r).attr('fill', (d) => alliance(d.alliance))
  f.g.append('g').selectAll('text').data(rows.filter((d) => !d.boulders)).join('text').attr('class', 'soft').attr('text-anchor', 'middle')
    .attr('x', (d) => left(d) + block / 2).attr('y', (d) => top(d) + step / 2 + 4).text('none')
  tip(marks, (d) => ({
    title: `${d.match}, ${d.alliance} alliance`,
    rows: [[d.goal, `${d.boulders} boulder${d.boulders === 1 ? '' : 's'}`, alliance(d.alliance)], ['Points in the match', d.score]],
  }))
}

export function takeaway(rows) {
  const count = (test) => d3.sum(rows.filter(test), (d) => d.boulders), all = count(() => true), low = count((d) => d.goal.startsWith('Low'))
  const results = [...groupBy(rows, 'match').values()].map((g) => { const [red, blue] = ['red', 'blue'].map((a) => g.find((d) => d.alliance === a).score); return red > blue ? 'red' : blue > red ? 'blue' : 'tie' })
  const times = (result) => results.filter((r) => r === result).length, ties = times('tie')
  const goals = low ? `${low} of the ${all} scored boulders went into the low goal` : `All ${all} scored boulders went into the high goal`
  return `${goals}, and only ${count((d) => d.goal === 'High goal in auto')} were high goals in auto. Blue scored ${count((d) => d.alliance === 'blue')} and red ${count((d) => d.alliance === 'red')}. `
    + `In matches, blue won ${times('blue')} and red won ${times('red')}${ties ? `, with ${ties} tied` : ''}: defenses and the tower bring points too.`
}
