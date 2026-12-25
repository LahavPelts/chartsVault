import { d3, frame, xAxis, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { kde, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2024-12',
  title: 'Do smoother drivers score more?',
  question: 'How many notes do robots score when scouts call the driving poor, average or very smooth?',
  form: 'Half-eye plot',
  family: 'distribution',
  data: 'scouting_4099.csv',
  scope: 'Four events of 2024 scouted by team 4099, every robot in every rated match, scouted by people',
  shape: '[{ rating, label, matches, mid, wide: [low, high], narrow: [low, high], density: [{ notes, share }] }] one row per rating',
  read: 'The hill shows how often each number of notes happened: high where many matches ended. All hills are drawn equally tall, so compare where they are, not their height. Under each hill, the dot is the middle match, the thick line covers two thirds of the matches and the thin line 95% of them. Scouts see the notes while they judge the driving, so part of the link may be in their heads. Robots that stopped working are left out.',
  adapt: 'Any rating from 1 to 5 against any number per match works. Change RATINGS and the notes column.',
}

const RATINGS = { 5: 'Very smooth', 4: 'Smooth', 3: 'Average', 2: 'Poor', 1: 'Very poor' }
const SMOOTH = 0.8   // in notes

export function prepare({ scouting_4099 }) {
  const runs = scouting_4099.filter((r) => r.on_schedule === 1 && r.entry === 1 && !r.disabled && r.driver_rating_1to5 !== null)
    .map((r) => ({ rating: r.driver_rating_1to5, notes: r.tele_speaker + r.tele_amp }))
  const groups = groupBy(runs, 'rating'), most = quantile(runs.map((r) => r.notes), 0.998)
  return Object.keys(RATINGS).map(Number).sort((a, b) => b - a).map((rating) => {
    const notes = groups.get(rating).map((r) => r.notes), at = kde(notes, SMOOTH), q = (p) => quantile(notes, p)
    return {
      rating, label: RATINGS[rating], matches: notes.length, mid: q(0.5), wide: [q(0.025), q(0.975)], narrow: [q(0.17), q(0.83)],
      density: d3.range(0, most + 0.1, 0.2).map((v) => ({ notes: v, share: at(v) + at(-v) })),   // nobody scores less than zero, so that side is folded back
    }
  })
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) > 560, row = 88, hill = 56
  const f = frame(el, { height: rows.length * row + 50, margin: { top: 4, left: wide ? 112 : 88, right: 16 } })
  const x = d3.scaleLinear([0, rows[0].density.at(-1).notes], [0, f.w])

  xAxis(f, x, { label: 'Notes scored in one match, while driving', grid: true })
  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * row + hill + 8})`)
  g.append('path').attr('fill', C.s1).attr('d', (d) => { const top = d3.max(d.density, (p) => p.share); return d3.area((p) => x(p.notes), 0, (p) => (-hill * p.share) / top)(d.density) })
  g.append('line').attr('x2', f.w).attr('stroke', C.axis)
  const line = (key, width) => g.append('line').attr('x1', (d) => x(d[key][0])).attr('x2', (d) => x(d[key][1])).attr('y1', 11).attr('y2', 11).attr('stroke', C.ink).attr('stroke-width', width)
  line('wide', 1.5)
  line('narrow', 5)
  g.append('circle').attr('cx', (d) => x(d.mid)).attr('cy', 11).attr('r', 6).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  g.append('text').attr('class', 'strong').attr('x', -12).attr('y', -18).attr('text-anchor', 'end').style('font-size', '12px').text((d) => d.label)
  g.append('text').attr('class', 'soft').attr('x', -12).attr('y', -3).attr('text-anchor', 'end').text((d) => `${d.matches} ${wide ? 'robot-matches' : 'matches'}`)
  const hits = g.append('rect').attr('y', -hill).attr('width', f.w).attr('height', row - 8).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: `Driving: ${d.label.toLowerCase()}`, rows: [['Middle match', `${fmt.auto(d.mid)} notes`], ['Two thirds of matches', d.narrow.map(fmt.auto).join(' to ')], ['95% of matches', d.wide.map(fmt.auto).join(' to ')], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const best = rows[0], middle = rows.find((d) => d.rating === 3)
  return `With ${best.label.toLowerCase()} driving the middle match has ${fmt.auto(best.mid)} notes, with ${middle.label.toLowerCase()} driving ${fmt.auto(middle.mid)}. The hills still overlap a lot: two thirds of the ${middle.label.toLowerCase()} matches lie anywhere from ${fmt.auto(middle.narrow[0])} to ${fmt.auto(middle.narrow[1])} notes.`
}
