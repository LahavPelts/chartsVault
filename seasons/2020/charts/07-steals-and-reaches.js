import { d3, frame, xAxis, yAxis, legend, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, rank } from '../../../lib/data.js'

export const meta = {
  id: '2020-07',
  title: 'Which late picks were a steal?',
  question: 'Which robots turned out better than their place in the alliance draft?',
  form: 'Pick value chart',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Israel district events 1 and 2, 2020: the 24 robots of the 8 playoff alliances at each event',
  shape: '[{ event, team, name, spot, place, gain, captain }] one row per robot. gain = places better than its spot in the draft; robots below the line are not named',
  read: 'Left to right is the order in which robots joined an alliance, captains included. Up is a better rating at the end of the event, compared with the other 23. The rating is EPA, the points a robot adds to its alliance in a match. On the line, a robot was as good as its spot. Above the line it was a steal: better than its spot suggested. The last spots can hardly go down, so look for big distances from the line.',
  adapt: 'Change EVENTS to yours. Teams picked as a backup are left out. Any rating works in place of epa.',
}

const EVENTS = { '2020isde1': 'Israel event 1', '2020isde2': 'Israel event 2' }
const ALLIANCES = 8
const NAMED = 3

export function prepare({ teams }) {
  return Object.entries(EVENTS).flatMap(([event, label]) => {
    const drafted = teams.filter((t) => t.event === event && t.pick !== null && t.pick <= 2).map((t) => {
      const seed = +String(t.alliance).replace(/\D/g, '')
      // captain and first pick alternate; the second round runs back from alliance 8 to alliance 1
      const spot = t.pick === 2 ? 3 * ALLIANCES + 1 - seed : 2 * seed - 1 + t.pick
      return { event: label, team: t.team, name: t.name, spot, epa: t.epa, captain: t.pick === 0 }
    })
    return rank(drafted, 'epa', { name: 'place' }).map((d) => ({ ...d, gain: d.spot - d.place }))
      .map((d) => (d.gain < 0 ? { ...d, team: 'not named', name: '' } : d))
  })
}

export function draw(el, rows) {
  const wide = el.clientWidth > 560, events = [...groupBy(rows, 'event')], n = d3.max(rows, (d) => d.spot)
  const f = frame(el, { height: wide ? 400 : 680, margin: { top: 44, left: 34, right: 12 } })
  legend(f, [{ label: 'Picked, better than its spot', color: C.s2, shape: 'dot' }, { label: 'Other picks', color: C.s1, shape: 'dot' }, { label: 'Captain (not picked)', color: C.muted, shape: 'dot' }])
  const gap = wide ? 46 : 84, w = wide ? (f.w - gap) / 2 : f.w, h = wide ? f.h : (f.h - gap) / 2

  events.forEach(([event, robots], i) => {
    const p = { ...f, w, h, g: f.g.append('g').attr('transform', wide ? `translate(${i * (w + gap)},0)` : `translate(0,${i * (h + gap)})`) }
    const x = d3.scaleLinear([0.4, n + 0.6], [0, w]), y = d3.scaleLinear([0.4, n + 0.6], [0, h]), values = [1, 6, 12, 18, 24].filter((v) => v <= n)
    const px = (d) => x(d.spot), py = (d) => y(d.place), color = (d) => (d.captain ? C.muted : d.gain > 0 ? C.s2 : C.s1)
    p.g.append('path').attr('d', `M0,0H${w}V${h}Z`).attr('fill', C.faint)
    xAxis(p, x, { label: 'Spot in the draft', values, format: d3.format('d') })
    yAxis(p, y, { label: 'Place by rating', values, format: d3.format('d') })
    p.g.append('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', -26).style('font-size', '13px').text(event)
    p.g.append('line').attr('class', 'ref').attr('x2', w).attr('y2', h)
    p.g.append('text').attr('class', 'soft').attr('x', w - 6).attr('y', 14).attr('text-anchor', 'end').text('better than its spot')
    const marks = p.g.append('g').selectAll('circle').data(robots).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => (d.captain ? 4 : 5.5)).attr('fill', color).attr('stroke', C.surface)
    const steals = d3.sort(robots.filter((d) => !d.captain && d.gain > 0), (d) => -d.gain).slice(0, NAMED)
    labelPoints(p, steals, { x: px, y: py, text: (d) => d.team, avoid: robots, cls: 'strong' })
    tip(marks, (d) => ({ title: d.gain < 0 ? 'A robot below the line' : `${d.team} ${d.name}`, rows: [['Spot in the draft', d.captain ? `${d.spot} (captain)` : d.spot, color(d)], ['Place by rating', d.place], ['EPA', fmt.one(d.epa)]] }))
  })
}

export function takeaway(rows) {
  const best = d3.greatest(rows.filter((d) => !d.captain), (d) => d.gain), late = rows.filter((d) => d.spot > 2 * ALLIANCES), strong = late.filter((d) => d.place <= 1.5 * ALLIANCES).length
  return `${best.team} was only spot ${best.spot} in the draft of ${best.event} but ended ${fmt.nth(best.place)} of ${3 * ALLIANCES} by rating, the best steal. Of the ${late.length} robots picked in the last round, ${strong} ended in the top half by rating.`
}
