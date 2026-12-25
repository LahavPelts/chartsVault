import { d3, frame, xAxis, yAxis, legend, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, sd } from '../../../lib/stats.js'

export const meta = {
  id: '2023-38',
  title: 'Who counts too low, and who is unsteady?',
  question: 'Does a scout miss pieces every time, which we can correct, or now and then, which we cannot?',
  form: 'Bias-and-spread plot',
  family: 'quality',
  data: ['scouting_wildstang.csv', 'grid_nodes_wildstang.csv'],
  scope: 'Midwest Regional 2023, scouts who helped to count at least 12 alliances, compared with the official grid',
  shape: '[{ scouts, alliances, bias, spread }] one row per scout, or per group that always sat together',
  read: 'A dot is a scout, with a code instead of a name. Three scouts count one alliance together, so each gets the error of the whole alliance: scouted pieces minus official pieces. Left means their alliances are counted too low on average. High means the error changes a lot from match to match (standard deviation, the usual distance from the average). The shaded area is the goal. Dots that lie close together have no code; point at them to see it. Partners share the error, so use this to offer help, not to rank people.',
  adapt: 'You need a scout code on every row and one official number per alliance: pieces, points or climbs. Set GOAL to the error you can accept.',
}

const EVENT = '2023ilch', ENOUGH = 12
const GOAL = { bias: 1, spread: 1.5 }   // pieces per alliance

export function prepare({ scouting_wildstang, grid_nodes_wildstang }) {
  const id = (r) => `${r.match} ${r.alliance}`
  const official = d3.rollup(grid_nodes_wildstang.filter((n) => n.event === EVENT && n.final_piece), (g) => g.length, id)
  const full = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), id)].filter(([, g]) => g.length === 3)
  const counts = full.flatMap(([key, g]) => g.map((r) => ({ scout: r.scouter, key, error: d3.sum(g, (q) => q.auto_pieces + q.tele_pieces) - (official.get(key) ?? 0) })))
  const scouts = [...groupBy(counts, 'scout')].map(([scout, g]) => {
    const errors = g.map((r) => r.error)
    return { scout, keys: g.map((r) => r.key).join(), alliances: g.length, bias: mean(errors), spread: sd(errors) }
  })
  // two scouts who always counted the same alliances cannot be told apart, so they share a dot
  return [...groupBy(scouts.filter((s) => s.alliances >= ENOUGH), 'keys').values()]
    .map((g) => ({ scouts: g.map((s) => s.scout).join(' + '), people: g.length, alliances: g[0].alliances, bias: g[0].bias, spread: g[0].spread }))
}

const inGoal = (d) => Math.abs(d.bias) <= GOAL.bias && d.spread <= GOAL.spread

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: wide ? 420 : 360, margin: { top: 26, right: 14 } }), r = wide ? 7 : 5.5
  const far = Math.max(1.5, Math.ceil(2 * d3.max(rows, (d) => Math.abs(d.bias)) + 0.2) / 2)
  const x = d3.scaleLinear([-far, Math.max(GOAL.bias, d3.max(rows, (d) => d.bias)) + 0.35], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.spread) * 1.12], [f.h, 0])

  legend(f, [{ label: 'reaches the goal', color: C.s1, shape: 'dot' }, { label: 'not yet', color: C.s4, shape: 'dot' }])
  f.g.append('rect').attr('x', x(-GOAL.bias)).attr('y', y(GOAL.spread)).attr('width', x(GOAL.bias) - x(-GOAL.bias)).attr('height', f.h - y(GOAL.spread))
    .attr('fill', 'var(--q1)')
  f.g.append('text').attr('class', 'strong').attr('x', x(0)).attr('y', f.h - 26).attr('text-anchor', 'middle').style('font-size', '13px').text('The goal')
  f.g.append('text').attr('class', 'soft').attr('x', x(0)).attr('y', f.h - 10).attr('text-anchor', 'middle')
    .text(wide ? `at most ${GOAL.bias} piece off, steady` : 'close and steady')
  xAxis(f, x, { label: 'Average error, pieces per alliance', format: (v) => fmt.signed(v) })
  yAxis(f, y, { label: 'Spread of the error, pieces' })
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y2', y(0) - 44).attr('stroke', C.ink2)
  f.g.append('text').attr('class', 'soft halo').attr('x', x(0) - 6).attr('y', 8).attr('text-anchor', 'end').text('← counted too low')
  if (wide) f.g.append('text').attr('class', 'soft halo').attr('x', x(0) + 6).attr('y', 8).text('counted too high →')

  const px = (d) => x(d.bias), py = (d) => y(d.spread)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (inGoal(d) ? C.s1 : C.s4)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const alone = (d) => rows.every((q) => q === d || Math.hypot(px(q) - px(d), py(q) - py(d)) > 3.5 * r)
  labelPoints(f, rows.filter(alone), { x: px, y: py, r, avoid: rows, text: (d) => d.scouts })
  tip(marks, (d) => ({
    title: d.people > 1 ? `Scouts ${d.scouts}, always together` : `Scout ${d.scouts}`,
    rows: [['Alliances counted', d.alliances], ['Average error', `${fmt.signed(d.bias)} pieces`], ['Spread', `${fmt.one(d.spread)} pieces`]],
  }))
}

export function takeaway(rows) {
  const people = (list) => d3.sum(list, (d) => d.people), all = people(rows), low = people(rows.filter((d) => d.bias < 0)), good = people(rows.filter(inGoal))
  const cause = low === all ? `All ${all} scouts are below zero, so the main cause is probably shared, such as the form or the view, and not one person.` : `${low} of ${all} scouts are below zero.`
  return `${cause} The average alliance count is ${fmt.one(Math.abs(d3.sum(rows, (d) => d.bias * d.people) / all))} pieces too ${low > all / 2 ? 'low' : 'high'}. ${good} ${good === 1 ? 'scout reaches' : 'scouts reach'} the goal: close on average and steady.`
}
