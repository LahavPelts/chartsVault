import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-39',
  title: 'Which defenses can each robot cross?',
  question: 'Which of the most versatile robots have proved themselves on which defense?',
  form: 'Capability checklist',
  family: 'cards',
  data: 'cycles_citrus1678.csv',
  scope: 'Sacramento Regional 2016, the 12 most versatile of 60 robots in qualification matches',
  shape: '[{ team, reliable, cells: [{ defense, tries, made, state }] }] one row per robot, most reliable crossings first',
  read: 'One row per robot, one column per defense. A full circle with a tick means reliable: at least three tries and 80% of them worked. A half circle means the robot has done it, but fewer than three times or not always. The small numbers are crossings that worked out of all tries. Counted by scouts. Every robot met only the defenses chosen for its own matches, so “never tried” does not mean it cannot.',
  adapt: 'Works for any list of skills with tries and successes. Change DEFENSES to next season’s actions and set RELIABLE to what you would trust in a playoff.',
}

const EVENT = '2016cada', SHOW = 12
const RELIABLE = { tries: 3, rate: 0.8 }
const DEFENSES = { low_bar: 'Low Bar', portcullis: 'Portcullis', cheval_de_frise: 'Cheval de Frise', moat: 'Moat', ramparts: 'Ramparts', drawbridge: 'Drawbridge', sally_port: 'Sally Port', rock_wall: 'Rock Wall', rough_terrain: 'Rough Terrain' }
const STATES = { reliable: 'Reliable', done: 'Has done it', tried: 'Tried, not yet', never: 'Never tried' }

export function prepare({ cycles_citrus1678 }) {
  const robots = [...groupBy(cycles_citrus1678.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => {
    const cells = Object.entries(DEFENSES).map(([key, defense]) => {
      const own = g.filter((r) => r.defense === key), tries = own.length, made = d3.sum(own, (r) => r.success)
      return { team, defense, tries, made, state: !tries ? 'never' : !made ? 'tried' : tries >= RELIABLE.tries && made / tries >= RELIABLE.rate ? 'reliable' : 'done' }
    })
    return { team, reliable: cells.filter((c) => c.state === 'reliable').length, made: d3.sum(cells, (c) => c.made), cells }
  })
  return d3.sort(robots, (d) => -d.reliable, (d) => -d.made).slice(0, SHOW)
}

/** One symbol per state: different shapes, so it also works without colour. */
function icon(cell, state) {
  const s = cell.append('svg').attr('width', 18).attr('height', 18).attr('viewBox', '-9 -9 18 18').style('display', 'inline-block').style('vertical-align', 'middle')
  const is = (name) => s.filter((d) => state(d) === name)
  is('reliable').append('circle').attr('r', 8).attr('fill', C.s1)
  is('reliable').append('path').attr('d', 'M-3.8,0.2L-1,3L4,-3').attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 2.2)
  is('done').append('path').attr('d', 'M0,-7A7,7 0 0 0 0,7Z').attr('fill', C.s1)
  is('done').append('circle').attr('r', 7).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2)
  is('tried').append('circle').attr('r', 7).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2)
  is('tried').append('path').attr('d', 'M-2.6,-2.6L2.6,2.6M2.6,-2.6L-2.6,2.6').attr('stroke', C.s2).attr('stroke-width', 2)
  is('never').append('path').attr('d', 'M-3.5,0H3.5').attr('stroke', C.muted).attr('stroke-width', 2)
}

export function draw(el, rows) {
  const root = panel(el), small = el.clientWidth < 560, names = Object.values(DEFENSES)
  const key = root.append('div').attr('class', 'vc-legend').style('margin-bottom', '10px').selectAll('span').data(Object.keys(STATES)).join('span')
  icon(key, (d) => d)
  key.append('em').style('font-style', 'normal').text((d) => STATES[d])

  const table = root.append('table').style('table-layout', 'fixed').style('width', '100%'), pad = small ? '3px 0' : '4px 2px'
  const head = table.append('thead').append('tr').selectAll('th').data(['Robot', ...names, 'Reliable']).join('th').style('text-align', (d, i) => (i ? 'center' : 'left')).style('vertical-align', 'bottom')
    .style('padding', pad).style('width', (d, i) => (i ? 'auto' : small ? '38px' : '52px'))
  head.append('span').text((d) => (small ? d.replaceAll(' ', '\u00a0') : d)).filter((d, i) => small && i).style('writing-mode', 'vertical-rl').style('transform', 'rotate(180deg)').style('display', 'inline-block')
  const row = table.append('tbody').selectAll('tr').data(rows).join('tr')
  row.append('td').style('padding', pad).style('font-weight', 650).text((d) => d.team)
  const cell = row.selectAll('.can').data((d) => d.cells).join('td').attr('class', 'can').style('text-align', 'center').style('padding', pad)
  icon(cell, (d) => d.state)
  cell.append('div').style('color', 'var(--ink-2)').style('font-size', '10px').style('line-height', 1.2).style('min-height', '12px').text((d) => (d.tries ? `${d.made}/${d.tries}` : ''))
  row.append('td').style('text-align', 'center').style('padding', pad).style('font-weight', 650).style('font-size', '14px').text((d) => d.reliable)
  tip(cell, (d) => ({ title: `${d.team}: ${d.defense}`, rows: [['State', STATES[d.state]], ['Crossings that worked', d.tries ? `${d.made} of ${d.tries} (${fmt.pct(d.made / d.tries)})` : 'no tries']] }))
}

export function takeaway(rows) {
  const total = Object.keys(DEFENSES).length, most = rows[0].reliable, best = rows.filter((d) => d.reliable === most)
  const untriedBy = (name) => rows.filter((d) => d.cells.find((c) => c.defense === name).state === 'never').length
  const gap = d3.greatest(Object.values(DEFENSES), untriedBy)
  return `${best.length <= 3 ? new Intl.ListFormat('en').format(best.map((d) => String(d.team))) : `${best.length} robots`} ${best.length === 1 ? 'is' : 'are'} reliable on ${most} of the ${total} defenses. The ${gap} is the big unknown: ${untriedBy(gap)} of these ${rows.length} robots never tried it.`
}
