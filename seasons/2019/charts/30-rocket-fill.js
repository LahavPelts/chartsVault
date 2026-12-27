import { d3, frame, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-30',
  title: 'Which part of the rocket stays empty?',
  question: 'How often is each opening of the rocket filled, and does that change at bigger events?',
  form: 'Rocket diagram',
  family: 'field',
  data: 'matches.csv',
  scope: 'Three events of 2019 at three stages of the season, 251 qualification matches',
  shape: '[{ event, stage, alliances, level, piece, filled }] one row per event, rocket level and piece; filled is a share from 0 to 1',
  read: 'A rocket has three levels. Each level has a hatch on both sides for a panel and a port in the middle for two pieces of cargo. The number says how often those places were filled when the match ended; a stronger colour is more often. The official count joins the left and right side and both rockets of an alliance.',
  adapt: 'For another tall target, change LEVELS, PIECES and PLACES, then move the openings in draw().',
}

const EVENTS = [
  { event: '2019isde1', stage: 'District event', name: 'Israel' },
  { event: '2019oncmp1', stage: 'District championship', name: 'Ontario' },
  { event: '2019cur', stage: 'World championship', name: 'Curie division' },
]
const LEVELS = [{ level: 'High', key: 'high' }, { level: 'Middle', key: 'mid' }, { level: 'Low', key: 'low' }]
const PIECES = [{ piece: 'Hatch panels', key: 'hatch' }, { piece: 'Cargo', key: 'cargo' }]
const PLACES = 4   // per level and piece: two on each of the alliance's two rockets

export function prepare({ matches }) {
  return EVENTS.flatMap(({ event, stage, name }) => {
    const played = matches.filter((m) => m.event === event && m.level === 'qm')
    return LEVELS.flatMap((l) => PIECES.map((p) => (
      { event: name, stage, alliances: played.length, level: l.level, piece: p.piece, filled: mean(played.map((m) => m[`rocket_${p.key}_${l.key}`])) / PLACES })))
  })
}

export function draw(el, rows) {
  const wide = el.clientWidth >= 560
  const f = frame(el, { height: 440, margin: { top: 44, left: wide ? 58 : 2, right: wide ? 20 : 2, bottom: 12 } })
  const stages = [...new Set(rows.map((d) => d.stage))], levels = [...new Set(rows.map((d) => d.level))]
  const x = d3.scaleBand(stages, [0, f.w]), y = d3.scaleBand(levels, [62, f.h - 14])
  const half = Math.min(84, x.bandwidth() / 2 - 5), nose = half * (wide ? 0.44 : 0.36), color = seq([0, 0.75])
  rampLegend(f, color, { label: 'How often filled', format: fmt.pct })

  const rocket = f.g.append('g').selectAll('g').data(stages).join('g').attr('transform', (s) => `translate(${x(s) + x.bandwidth() / 2},0)`)
  rocket.append('path').attr('fill', C.faint).attr('stroke', C.axis)
    .attr('d', `M${-half},${f.h}V84C${-half},38 ${-half * 0.5},12 0,2C${half * 0.5},12 ${half},38 ${half},84V${f.h}Z`)
  rocket.append('path').attr('fill', 'none').attr('stroke', C.axis)
    .attr('d', `M${-nose},${f.h}V62M${nose},${f.h}V62` + levels.slice(1).map((l) => `M${-half},${y(l)}H${half}`).join(''))
  rocket.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', -28).text((s) => (wide ? s : s.replace('championship', 'champs')))
  rocket.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', -12).text((s) => rows.find((d) => d.stage === s).event)
  if (wide) f.g.append('g').selectAll('text').data(levels).join('text').attr('class', 'strong').attr('x', -f.margin.left + 2)
    .attr('y', (l) => y(l) + y.bandwidth() / 2 + 4).text((l) => l)

  const side = (half - nose) / 2 - 4, port = Math.min(nose - 4, 34)
  const holes = rows.flatMap((d) => (d.piece === 'Cargo'
    ? [{ ...d, dx: 0, rx: port, ry: port, dy: -6 }]
    : [-1, 1].map((s) => ({ ...d, dx: s * (half + nose) / 2, rx: side, ry: Math.min(38, side * 1.75), dy: 10 }))))
  const at = (d) => `translate(${x(d.stage) + x.bandwidth() / 2 + d.dx},${y(d.level) + y.bandwidth() / 2 + d.dy})`
  const marks = f.g.append('g').selectAll('ellipse').data(holes).join('ellipse').attr('transform', at)
    .attr('rx', (d) => d.rx).attr('ry', (d) => d.ry).attr('fill', (d) => color(d.filled)).attr('stroke', C.axis)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(holes).join('text').attr('class', 'strong').attr('transform', at)
    .attr('text-anchor', 'middle').attr('y', 4)
    .style('fill', (d) => inkOn(color(d.filled))).style('font-size', wide ? '12px' : '11px').text((d) => (wide ? fmt.pct(d.filled) : Math.round(100 * d.filled)))
  tip(marks, (d) => ({ title: `${d.piece}, ${d.level.toLowerCase()} level`,
      rows: [['Filled', fmt.pct(d.filled), color(d.filled)], ['Event', `${d.stage}, ${d.event}`], ['Alliances counted', d.alliances]] }))
}

export function takeaway(rows) {
  const last = rows.at(-1).stage, get = (stage, level, piece) => rows.find((d) => d.stage === stage && d.level === level && d.piece === piece).filled
  return `The high level stays empty most. Even at the ${last.toLowerCase()} only ${fmt.pct(get(last, 'High', 'Cargo'))} of its cargo places are filled, while ${fmt.pct(get(last, 'Low', 'Hatch panels'))} of the low hatches get a panel. At the ${rows[0].stage.toLowerCase()} those numbers are ${fmt.pct(get(rows[0].stage, 'High', 'Cargo'))} and ${fmt.pct(get(rows[0].stage, 'Low', 'Hatch panels'))}.`
}
