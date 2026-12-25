import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-06',
  title: 'How full does the vault get?',
  question: 'Do playoff alliances fill all nine places in the vault, or use their cubes somewhere else?',
  form: 'Cube pictogram',
  family: 'composition',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Wilsonville district event 2018, playoff matches, official data',
  shape: '[{ alliance, cubes, matches }] one row per playoff alliance',
  read: 'Each block is one alliance’s vault with room for nine cubes. Yellow cubes are its average per playoff match; a half-full cube is half a cube. A cube in the vault is worth 5 points and pays for power-ups, which are short bonuses.',
  adapt: 'Good for any small count with a fixed maximum. Change SLOTS and COLUMNS to the shape of your scoring place.',
}

const EVENT = '2018orwil'
const SLOTS = 9, COLUMNS = 3, POINTS_PER_CUBE = 5

export function prepare({ matches, teams }) {
  const seat = new Map(teams.filter((t) => t.event === EVENT && t.alliance !== null).map((t) => [t.team, +String(t.alliance).replace(/\D/g, '')]))
  const playoffs = matches.filter((m) => m.event === EVENT && m.level !== 'qm' && m.vault_points !== null).map((m) => ({ ...m, alliance: seat.get(m.team1) }))
  return sortBy(summarise(playoffs, 'alliance', { cubes: (g) => mean(g.map((m) => m.vault_points)) / POINTS_PER_CUBE, matches: (g) => g.length }), 'alliance')
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, across = W < 500 ? 2 : 4, down = Math.ceil(rows.length / across)
  const cell = W / across, cube = Math.min(42, (cell - 34) / COLUMNS), gap = 4, block = COLUMNS * (cube + gap) - gap, rowH = block + 62
  const f = frame(el, { height: down * rowH - 18, margin: { top: 0, right: 0, bottom: 0, left: 0 } })

  const card = f.g.selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % across) * cell + (cell - block) / 2},${Math.floor(i / across) * rowH + 40})`)
  card.append('text').attr('class', 'strong').attr('y', -22).style('font-size', '13px').text((d) => `Alliance ${d.alliance}`)
  card.append('text').attr('class', 'soft').attr('y', -7).text((d) => `${fmt.auto(d.cubes)} cubes, ${d.matches} ${d.matches === 1 ? 'match' : 'matches'}`)

  // the vault fills from the bottom row up, left to right; `level` is how much of this one cube is filled
  const slots = card.selectAll('g').data((d) => d3.range(SLOTS).map((i) => ({
    x: (i % COLUMNS) * (cube + gap), y: block - cube - Math.floor(i / COLUMNS) * (cube + gap), level: Math.max(0, Math.min(1, d.cubes - i)),
  }))).join('g').attr('transform', (s) => `translate(${s.x},${s.y})`)
  slots.append('rect').attr('width', cube).attr('height', cube).attr('rx', 4).attr('fill', C.faint)
  slots.filter((s) => s.level > 0).append('path').attr('fill', C.s4)
    .attr('d', (s) => { const h = s.level * cube, r = Math.min(4, h / 2); return `M0,${cube - h + r}a${r},${r} 0 0 1 ${r},${-r}h${cube - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${2 * r - cube}a${r},${r} 0 0 1 ${-r},${-r}z` })
  slots.append('rect').attr('x', 0.5).attr('y', 0.5).attr('width', cube - 1).attr('height', cube - 1).attr('rx', 4).attr('fill', 'none').attr('stroke', C.axis)

  const target = card.append('rect').attr('width', block).attr('height', block).attr('fill', 'transparent')
  tip(target, (d) => ({ title: `Alliance ${d.alliance}`, rows: [['Cubes per match', fmt.one(d.cubes), C.s4], ['Vault points per match', fmt.one(d.cubes * POINTS_PER_CUBE)], ['Playoff matches', d.matches]] }))
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.cubes), low = rows.filter((d) => d.cubes < SLOTS / 3).length, average = d3.sum(rows, (d) => d.cubes * d.matches) / d3.sum(rows, (d) => d.matches)
  return `Alliance ${best.alliance} averaged ${fmt.auto(best.cubes)} of ${SLOTS} possible vault cubes a match, worth ${fmt.int(best.cubes * POINTS_PER_CUBE)} points. The average over all playoff matches was ${fmt.one(average)}, and ${low} of the ${rows.length} alliances stayed below ${SLOTS / 3}.`
}
