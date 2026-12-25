import { d3, frame, seq, rampLegend, inkOn, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2018-19',
  title: 'Who was picked when?',
  question: 'In which order did alliances choose partners, and which strong robot was still free late?',
  form: 'Draft order snake',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Carson division 2018, 8 captains and the 24 robots they picked',
  shape: '[{ alliance, round, order, team, name, rating }] one row per robot; captains have round 0',
  read: 'Follow the line: alliance 1 picks first, the order turns around at each end, and the last alliance picks twice in a row. The colour shows the rating (EPA, the points a robot adds per match) after the event, so captains could not know it yet.',
  adapt: 'Change EVENT. The number of rounds comes from the data: most events have two, a championship has three.',
}

const EVENT = '2018cars', ALLIANCES = 8

export function prepare({ teams }) {
  return teams.filter((t) => t.event === EVENT && t.alliance !== null).map((t) => {
    const place = t.pick % 2 ? t.alliance : ALLIANCES + 1 - t.alliance   // even rounds run backwards
    return { alliance: t.alliance, round: t.pick, order: t.pick ? (t.pick - 1) * ALLIANCES + place : null, team: t.team, name: t.name, rating: t.epa }
  }).sort((a, b) => a.round - b.round || a.order - b.order || a.alliance - b.alliance)
}

const lastGem = (rows) => d3.greatest(rows.filter((d) => d.round === d3.max(rows, (r) => r.round)), (d) => d.rating)

export function draw(el, rows) {
  const small = el.clientWidth < 500, rounds = d3.max(rows, (d) => d.round), gem = lastGem(rows)
  const f = frame(el, { height: 90 + (rounds + 1) * 84, margin: { top: 44, left: small ? 32 : 82, right: small ? 14 : 34, bottom: 34 } })
  const x = d3.scalePoint(d3.range(1, ALLIANCES + 1), [0, f.w]).padding(0.5), y = d3.scaleLinear([0, rounds], [18, f.h - 18])
  const wide = Math.min(60, x.step() - 4), high = 32, color = seq(d3.extent(rows, (d) => d.rating)), turn = small ? 20 : 44

  rampLegend(f, color, { label: 'Rating (EPA)', format: fmt.int })
  f.g.append('text').attr('class', 'soft').attr('x', small ? 0 : x(1) - wide / 2).attr('y', -30).text('Alliance')
  f.g.append('g').selectAll('text').data(x.domain()).join('text').attr('class', 'strong').attr('x', x).attr('y', -12).attr('text-anchor', 'middle').text((a) => a)
  f.g.append('g').selectAll('text').data(d3.range(rounds + 1)).join('text').attr('x', -f.margin.left + 2).attr('y', (r) => y(r) + 4)
    .text((r) => (small ? (r ? `R${r}` : 'Cap') : r ? `Round ${r}` : 'Captains'))

  // the path: along a round, around the bend, back along the next one
  let path = `M${x(1)},${y(1)}`
  d3.range(1, rounds + 1).forEach((r) => {
    const end = x(r % 2 ? ALLIANCES : 1), out = r % 2 ? turn : -turn
    path += `H${end}`
    if (r < rounds) path += `C${end + out},${y(r)} ${end + out},${y(r + 1)} ${end},${y(r + 1)}`
  })
  f.g.append('path').attr('d', path).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 3)
  const gaps = d3.range(1, rounds + 1).flatMap((r) => d3.range(1, ALLIANCES).map((a) => ({ x: (x(a) + x(a + 1)) / 2, y: y(r), back: r % 2 === 0 })))
  if (!small) f.g.append('g').selectAll('path').data(gaps).join('path').attr('d', 'M-3,-4L3,0L-3,4').attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 1.5)
    .attr('transform', (d) => `translate(${d.x},${d.y}) scale(${d.back ? -1 : 1},1)`)

  const chips = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.alliance) - wide / 2).attr('y', (d) => y(d.round) - high / 2)
    .attr('width', wide).attr('height', high).attr('rx', 5).attr('fill', (d) => color(d.rating)).attr('stroke', (d) => (d === gem ? C.ink : C.surface)).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('x', (d) => x(d.alliance)).attr('y', (d) => y(d.round) + 4)
    .attr('text-anchor', 'middle').style('font-weight', 600).style('fill', (d) => inkOn(color(d.rating))).text((d) => d.team)
  f.g.append('g').selectAll('text').data(rows.filter((d) => d.order)).join('text').attr('class', 'soft').attr('x', (d) => x(d.alliance)).attr('y', (d) => y(d.round) - high / 2 - 5)
    .attr('text-anchor', 'middle').style('font-size', '10px').text((d) => d.order)
  f.g.append('text').attr('class', 'strong').attr('x', Math.min(x(gem.alliance) + wide / 2, f.w)).attr('y', y(gem.round) + high / 2 + 16).attr('text-anchor', 'end').text(`Highest rating in the last round: ${gem.team}`)
  tip(chips, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Alliance', d.alliance], [d.order ? 'Picked' : 'Role', d.order ? fmt.nth(d.order) : 'Captain'], ['Rating', fmt.one(d.rating)]] }))
}

export function takeaway(rows) {
  const gem = lastGem(rows), picks = d3.max(rows, (d) => d.order), captains = rows.filter((d) => d.round === 0), beaten = captains.filter((d) => d.rating < gem.rating).length
  return `${gem.team} was pick ${gem.order} of ${picks}, yet its rating of ${fmt.int(gem.rating)} is higher than that of ${beaten} of the ${captains.length} captains. Strong robots can stay free until the last round.`
}
