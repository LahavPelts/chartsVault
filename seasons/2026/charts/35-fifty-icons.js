import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { uniqueBy } from '../../../lib/data.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2026-35',
  title: 'How many of 100 robots stop working?',
  question: 'Out of 100 robots on the schedule, how many play a normal match and how many break down, tip over or stay away?',
  form: 'Icon array',
  family: 'prediction',
  data: 'scouting_997.csv',
  scope: 'Oregon State Fair event in March and Pacific Northwest championship in April 2026, scouted by the same team',
  shape: '[{ event, name, robots, kinds: [{ key, label, count, share, icons }] }] one row per event; icons add up to 100',
  read: 'Each small robot stands for 1 of 100, counted over all robots in all matches. "9%" is hard to feel; nine red robots in a crowd are not. Died means the robot stopped moving for part of the match or all of it. Only one robot at each event tipped over, too few for an icon. Shares are rounded so that the icons add up to 100. Scouts watched one robot each and wrote down what they saw. Use it to ask yourself: with three robots on our side, how often will all three work?',
  adapt: 'Change EVENTS and the tests in KINDS. Any yes or no answers per robot and match work, for example fouls or failed climbs.',
}

const EVENTS = { '2026orsal': 'First event, March', '2026pncmp': 'District championship, April' }
const KINDS = [   // the first test that fits decides
  { key: 'away', label: 'Did not come', test: (r) => r.no_show },
  { key: 'died', label: 'Died', test: (r) => r.died },
  { key: 'tipped', label: 'Tipped over', test: (r) => r.tipped },
  { key: 'fine', label: 'Played normally', test: () => true },
]

export function prepare({ scouting_997 }) {
  const trouble = (r) => KINDS.findIndex((k) => k.test(r))
  return Object.entries(EVENTS).map(([event, name]) => {
    // a few robots were scouted twice; keep the sheet that saw a problem
    const seen = uniqueBy(d3.sort(scouting_997.filter((r) => r.event === event && r.team_matches_schedule), trouble), (r) => `${r.match} ${r.team}`)
    const kinds = KINDS.map(({ key, label }, i) => { const count = seen.filter((r) => trouble(r) === i).length; return { key, label, count, share: count / seen.length, icons: Math.floor((100 * count) / seen.length) } })
    for (const k of d3.sort(kinds, (q) => q.icons - 100 * q.share).slice(0, 100 - d3.sum(kinds, (q) => q.icons))) k.icons++
    return { event, name, robots: seen.length, kinds }
  })
}

const COLOR = { away: C.ink2, died: C.bad, tipped: C.warn, fine: C.muted }
const wheel = (x) => `M${x - 2.4},9a2.4 2.4 0 1 0 4.8,0a2.4 2.4 0 1 0 -4.8,0Z`
const ROBOT = `M-8,-1h5v-7h6v7h5v8h-16Z${wheel(-5)}${wheel(5)}`   // drawn in a 24 by 24 box around 0,0

export function draw(el, rows) {
  const W = el.clientWidth || 720, small = W < 520, gap = small ? 20 : 56, w = (W - 12 - gap) / rows.length, cell = w / 10
  const f = frame(el, { height: Math.round(w) + (small ? 102 : 110), margin: { top: 34, right: 6, bottom: 6, left: 6 } }), size = small ? 0.62 : cell / 26
  legend(f, d3.reverse(KINDS).filter((k) => rows.some((d) => d.kinds.find((q) => q.key === k.key).icons)).map((k) => ({ label: k.label, color: COLOR[k.key], shape: k.key === 'away' ? 'ring' : 'rect' })))

  const side = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${i * (w + gap)},0)`)
  side.append('text').attr('class', 'strong').attr('y', -14).style('font-size', small ? '12px' : '14px').text((d) => (small ? d.name.split(',')[0] : d.name))
  const icons = side.append('g').selectAll('path').data((d) => d.kinds.flatMap((k) => d3.range(k.icons).map(() => ({ ...k, event: d })))).join('path')
    .attr('transform', (k, i) => `translate(${(i % 10 + 0.5) * cell},${(Math.floor(i / 10) + 0.5) * cell})scale(${size})${k.key === 'tipped' ? 'rotate(90)' : ''}`).attr('d', ROBOT)
    .attr('fill', (k) => (k.key === 'away' ? C.surface : COLOR[k.key])).attr('stroke', (k) => (k.key === 'away' ? COLOR.away : 'none')).attr('stroke-width', 1.5)
  tip(icons, (k) => { const r = rateInterval(k.count, k.event.robots); return { title: k.label, rows: [['Robots', `${k.count} of ${k.event.robots}`], ['Share', fmt.pct1(k.share)], ['95% range', `${fmt.pct1(r.low)} to ${fmt.pct1(r.high)}`]] } }, { focus: false })

  const sum = side.append('g').attr('transform', `translate(0,${w + (small ? 26 : 34)})`), stop = (d) => d3.sum(d.kinds.filter((k) => k.key !== 'fine'), (k) => k.icons)
  sum.append('text').attr('class', 'strong').style('font-size', small ? '20px' : '26px').text((d) => `${stop(d)} of 100`)
  sum.append('text').attr('class', 'soft').attr('y', 18).style('font-size', small ? '11px' : '13px').text(small ? 'had a problem' : 'did not play a normal match')
  sum.append('text').attr('class', 'soft').attr('y', 34).text((d) => small ? `from ${d.robots} robot-matches` : `from ${d.robots} robot-matches (one robot in one match)`)
}

export function takeaway(rows) {
  const [early, late] = rows, fine = (d) => d.kinds.find((k) => k.key === 'fine').share, died = (d) => d.kinds.find((k) => k.key === 'died').icons
  return `For every 100 robots sent to a match, ${died(early)} died at the first event and ${died(late)} at the district championship. Even there, all three robots of an alliance would work in only about ${fmt.pct(fine(late) ** 3)} of matches, if problems hit robots by chance.`
}
