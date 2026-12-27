import { d3, panel, legend, rampLegend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { field } from '../../../lib/field.js'

export const meta = {
  id: '2024-30',
  title: 'Is it better to shoot close or far?',
  question: 'How often do shots go in from right against the speaker, and from anywhere else?',
  form: 'Zone volume and accuracy map',
  family: 'field',
  data: ['cycles_wildstang.csv', 'scouting_wildstang.csv'],
  scope: 'Newton division 2024, teleop speaker shots in 125 qualification matches',
  shape: '[{ who, note, matches, zones: [{ zone, shots, made, perMatch, rate }] }] one row per map, the event first',
  read: 'Each map is one half of the field with the speaker on the left wall. A bigger circle means more shots per robot in a match; a stronger colour means more of them went in. Scouts recorded only two zones: touching the subwoofer (the ramp below the speaker) or anywhere else. So the right circle stands for the whole rest of the field, not for one spot. A grey circle means fewer than 10 shots: too few for a fair percentage, so the count is written instead.',
  adapt: 'Put your next opponents in ROBOTS. With exact shot positions, replace SPOTS by the average position of each zone.',
}

const EVENT = '2024new'
const ROBOTS = [[2974, 'lives at the subwoofer'], [1323, 'also scores from range']]
const SPOTS = { subwoofer: { x: 1.75, y: 5.55, name: 'Subwoofer' }, field: { x: 5.5, y: 3.6, name: 'Anywhere else' } }   // metres
const FEW = 10     // with fewer shots than this, write the count instead of a percentage
const SHOWN = ['blue_wing', 'blue_speaker', 'blue_subwoofer', 'blue_stage_zone', 'blue_amp']

export function prepare({ cycles_wildstang, scouting_wildstang }) {
  const shots = cycles_wildstang.filter((r) => r.event === EVENT), played = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team)
  const row = (who, note, own, matches) => {
    const byZone = groupBy(own, 'zone')
    return { who, note, matches, zones: Object.keys(SPOTS).map((zone) => { const g = byZone.get(zone) ?? [], made = d3.sum(g, (r) => r.made); return { zone, shots: g.length, made, perMatch: g.length / matches, rate: g.length ? made / g.length : null } }) }
  }
  return [row('Average robot', 'everyone at the event', shots, played.length),
    ...ROBOTS.map(([team, note]) => row(String(team), note, shots.filter((r) => r.team === team), played.filter((r) => r.team === team).length))]
}

export function draw(el, rows, { season }) {
  const root = panel(el), small = el.clientWidth < 560, head = root.append('div').attr('class', 'vc-head')
  const color = seq([0.6, 1]), busiest = d3.max(rows, (d) => d3.max(d.zones, (z) => z.perMatch))
  rampLegend({ head }, color, { label: 'Shots that went in', format: fmt.pct })
  head.append('span').text('Bigger circle = more shots a match')
  if (rows.some((d) => d.zones.some((z) => z.shots && z.shots < FEW))) legend({ head }, [{ label: `Fewer than ${FEW} shots`, color: C.muted, shape: 'dot' }])
  const fill = (z) => (z.shots < FEW ? C.muted : color(z.rate))
  const box = root.append('div').style('display', 'grid').style('grid-template-columns', small ? '1fr' : `repeat(${rows.length}, 1fr)`).style('gap', small ? '14px' : '10px')
  const simple = { field: { ...season.field, elements: season.field.elements.filter((e) => SHOWN.includes(e.key)) } }

  box.selectAll('div').data(rows).join('div').each(function (d) {
    const card = d3.select(this), title = card.append('div').style('margin', '0 0 6px 2px')
    title.append('strong').style('font-size', '14px').text(d.who)
    title.append('span').style('color', 'var(--ink-2)').style('margin-left', '7px').text(d.note)
    const f = field(card.append('div').node(), simple, { half: 'blue', maxHeight: small ? 190 : 300, margin: { top: 2, left: 2, right: 2, bottom: 2 } })
    const r = d3.scaleSqrt([0, busiest], [0, 1.62 * f.k]), px = (z) => f.X(SPOTS[z.zone].x), py = (z) => f.Y(SPOTS[z.zone].y), zones = d.zones.filter((z) => z.shots)
    const marks = f.g.append('g').selectAll('circle').data(zones).join('circle').attr('cx', px).attr('cy', py).attr('r', (z) => r(z.perMatch)).attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 2)
    const label = f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('g').data(zones).join('g').attr('transform', (z) => `translate(${px(z)},0)`)
    const inside = (z) => r(z.perMatch) >= 17
    label.append('text').attr('class', (z) => (inside(z) ? 'strong' : 'strong halo')).attr('y', (z) => py(z) + (inside(z) ? 5 : -r(z.perMatch) - 6)).style('font-size', '13px').style('fill', (z) => (inside(z) ? inkOn(fill(z)) : C.ink)).text((z) => (z.shots < FEW ? `${z.made} of ${z.shots}` : fmt.pct(z.rate)))
    label.append('text').attr('class', 'halo').attr('y', (z) => py(z) + r(z.perMatch) + 17).text((z) => SPOTS[z.zone].name)
    label.append('text').attr('class', 'soft halo').attr('y', (z) => py(z) + r(z.perMatch) + 32).text((z) => `${fmt.one(z.perMatch)} a match`)
    tip(marks, (z) => ({ title: `${d.who}: ${SPOTS[z.zone].name.toLowerCase()}`, rows: [['Shots', fmt.int(z.shots)], ['Went in', `${fmt.int(z.made)} (${fmt.pct(z.rate)})`], ['Shots per robot in a match', fmt.one(z.perMatch)]] }))
  })
}

export function takeaway([all, ...robots]) {
  const [near, far] = all.zones, ranged = d3.greatest(robots, (d) => d.zones[1].shots), close = d3.greatest(robots, (d) => d.zones[0].shots / (d.zones[0].shots + d.zones[1].shots))
  return `The average robot makes ${fmt.pct(near.rate)} of its close shots and ${fmt.pct(far.rate)} from anywhere else. Strong robots score in different ways: ${close.who} takes ${close.zones[0].shots} of ${close.zones[0].shots + close.zones[1].shots} shots at the subwoofer, while ${ranged.who} makes ${fmt.pct(ranged.zones[1].rate)} from range (${ranged.zones[1].made} of ${ranged.zones[1].shots}).`
}
