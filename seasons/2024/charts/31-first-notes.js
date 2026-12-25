import { d3, legend, inkOn, tip, alliance, C, fmt } from '../../../lib/vault.js'
import { uniqueBy } from '../../../lib/data.js'
import { field } from '../../../lib/field.js'

export const meta = {
  id: '2024-31',
  title: 'Which notes get picked up in auto?',
  question: 'In how many matches did a robot pick up each of the notes that start on the floor?',
  form: 'Pickup map',
  family: 'field',
  data: 'scouting_wildstang.csv',
  scope: 'Central Illinois regional 2024, 64 qualification matches',
  shape: '[{ key, name, side, matches, taken, share }] one row per starting note; taken is null where nobody recorded it',
  read: 'Every circle is a note that lies on the floor when the match begins. A bigger circle means it was picked up in more matches during auto, the first 15 seconds. Notes near a wall belong to one alliance, notes on the centre line are free for both. Empty rings were not recorded by the scouting app. At the Midwest regional, where the note in front of the speaker was recorded, it was taken more often than the other notes scouts could tick. Scouts missed some pickups, so the real numbers are a little higher.',
  adapt: 'Give each starting piece its column and the key of its shape in season.json in NOTES. Only compare pieces that were recorded in the same matches.',
}

const EVENT = '2024ilpe'
const NOTES = [
  ['wa', 'note_amp_side', 'Amp side note'], ['wb', 'note_middle', 'Note in front of the speaker'], ['wc', 'note_podium', 'Podium note'],
  ['ca', 'center_note_1', 'Centre note 1'], ['cb', 'center_note_2', 'Centre note 2'], ['cc', 'center_note_3', 'Centre note 3'], ['cd', 'center_note_4', 'Centre note 4'], ['ce', 'center_note_5', 'Centre note 5'],
]

export function prepare({ scouting_wildstang }) {
  const robots = scouting_wildstang.filter((r) => r.event === EVENT), matches = new Set(robots.map((r) => r.match)).size
  return NOTES.flatMap(([code, shape, name]) => {
    const column = `auto_note_${code}`
    return (code[0] === 'w' ? ['blue', 'red'] : ['both']).map((side) => {
      const own = robots.filter((r) => side === 'both' || r.alliance === side), known = own.some((r) => r[column] !== null)
      const taken = known ? uniqueBy(own.filter((r) => r[column] === 1), 'match').length : null
      return { key: side === 'both' ? shape : `${side}_${shape}`, name: side === 'both' ? name : `${name}, ${side} side`, side, matches, taken, share: known ? taken / matches : null }
    })
  })
}

export function draw(el, rows, { season }) {
  const f = field(el, season), small = f.w < 500
  legend(f, [{ label: 'Blue notes', color: C.blue, shape: 'dot' }, { label: 'Red notes', color: C.red, shape: 'dot' }, { label: 'Free for both', color: C.s1, shape: 'dot' }, { label: 'Not recorded', color: C.ink2, shape: 'ring' }])
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d.share)], [0, 0.68 * f.k]), fill = (d) => (d.side === 'both' ? C.s1 : alliance(d.side))
  const px = (d) => f.X(f.at(d.key).x), py = (d) => f.Y(f.at(d.key).y), known = rows.filter((d) => d.share !== null), unknown = rows.filter((d) => d.share === null)

  const rings = f.g.append('g').selectAll('circle').data(unknown).join('circle').attr('cx', px).attr('cy', py).attr('r', small ? 6 : 11).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2')
  const dots = f.g.append('g').selectAll('circle').data(known).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => r(d.share)).attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 2)
  const names = f.g.append('g').style('pointer-events', 'none')
  names.selectAll('.share').data(known).join('text').attr('class', small ? 'share strong halo' : 'share strong').attr('x', (d) => px(d) + (small ? (d.side === 'red' ? -1 : 1) * (r(d.share) + 3) : 0)).attr('y', (d) => py(d) + 4)
    .attr('text-anchor', (d) => (!small ? 'middle' : d.side === 'red' ? 'end' : 'start')).style('font-size', small ? '10px' : '12px').style('fill', (d) => (small ? C.ink : inkOn(fill(d)))).text((d) => fmt.pct(d.share))
  if (!small) names.selectAll('.wall').data(['blue_speaker', 'red_speaker']).join('text').attr('class', 'wall soft').attr('text-anchor', 'middle').attr('transform', (key) => `translate(${f.X(f.at(key).x) + 4},${f.Y(f.at(key).y)}) rotate(-90)`).style('font-size', '10px').text('Speaker')
  if (!small) names.selectAll('.none').data(unknown).join('text').attr('class', 'none soft halo').attr('x', (d) => px(d) + (d.side === 'red' ? -16 : 16)).attr('y', (d) => py(d) + 4).attr('text-anchor', (d) => (d.side === 'red' ? 'end' : 'start')).text('not recorded')
  tip(dots, (d) => ({ title: d.name, rows: [['Picked up in auto', `${d.taken} of ${d.matches} matches`], ['Share', fmt.pct(d.share)]] }))
  tip(rings, (d) => ({ title: d.name, rows: [['Picked up in auto', 'not recorded at this event']] }))
}

export function takeaway(rows) {
  const known = rows.filter((d) => d.share !== null), mean = (list) => d3.sum(list, (d) => d.taken) / d3.sum(list, (d) => d.matches)
  const near = known.filter((d) => d.side !== 'both'), centre = known.filter((d) => d.side === 'both'), low = d3.min(centre, (d) => d.share), high = d3.max(centre, (d) => d.share)
  return `On average, a recorded note near a speaker was picked up in ${fmt.pct(mean(near))} of matches. A centre note was picked up in only ${fmt.pct(mean(centre))} (from ${fmt.pct(low)} to ${fmt.pct(high)}), although both alliances may take it, so most of them were still free when teleop began.`
}
