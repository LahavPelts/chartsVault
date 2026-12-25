import { d3, frame, legend, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2019-31',
  title: 'Which cargo ship bays fill first?',
  question: 'Where do robots go in the sandstorm, and where do they go when the drivers can see again?',
  form: 'Cargo ship diagram',
  family: 'field',
  data: 'cycles_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, 90 qualification matches, every piece scouts saw placed on a ship',
  shape: '[{ phase, bay, piece, count, share, total }] one row per part of the match, bay and piece',
  read: 'The cargo ship from above, front end on the left. The outer block of each bay is its hatch panel, the inner circle its cargo. The numbers are shares: of 100 pieces placed on the ship in that part of the match, how many went here. The sandstorm is the first 15 seconds, when the drivers’ windows are covered. The two front bays start with cargo inside, so robots only bring panels there at first. The scouting team did not write down which long side is left or right, or the order of the side bays. The order here is a guess: the side bays used most in the sandstorm are drawn nearest the front.',
  adapt: 'Give each place of next season’s target a position in BAYS. Counting comes for free if each row is one placed piece.',
}

const PHASES = { sandstorm: 'Sandstorm, first 15 seconds', teleop: 'After the sandstorm' }
// where each bay code sits: distance from the front (0 to 1), and which edge of the ship its hatch is on
const BAYS = {
  4: [0, 'front', -1], 5: [0, 'front', 1],
  3: [0.36, 'side', -1], 2: [0.62, 'side', -1], 1: [0.88, 'side', -1],
  6: [0.36, 'side', 1], 7: [0.62, 'side', 1], 8: [0.88, 'side', 1],
}

export function prepare({ cycles_4611_ohcl }) {
  const ship = cycles_4611_ohcl.filter((r) => r.structure === 'cargo ship')
  return Object.keys(PHASES).flatMap((phase) => {
    const placed = ship.filter((r) => r.phase === phase)
    return Object.keys(BAYS).flatMap((bay) => ['hatch', 'cargo'].map((piece) => {
      const count = placed.filter((r) => String(r.bay_code) === bay && r.piece === piece).length
      return { phase, bay: +bay, piece, count, share: count / placed.length, total: placed.length }
    }))
  })
}

export function draw(el, rows) {
  const phases = Object.keys(PHASES), beside = el.clientWidth >= 600, gap = 36
  const shipW = beside ? (el.clientWidth - 16 - gap) / 2 : el.clientWidth - 16, shipH = 200, high = shipH + 66
  const f = frame(el, { height: (beside ? 1 : 2) * high + (beside ? 6 : 12), margin: { top: 6, left: 8, right: 8, bottom: 4 } })
  const color = seq([0, d3.max(rows, (d) => d.share)])
  rampLegend(f, color, { label: 'Share of pieces placed', format: fmt.pct })
  legend(f, [{ label: 'Outer block: hatch panel', color: C.axis }, { label: 'Circle: cargo', color: C.axis, shape: 'dot' }])

  const flap = 26, r = Math.min(19, shipW / 16)
  const ships = f.g.append('g').selectAll('g').data(phases).join('g')
    .attr('transform', (p, i) => `translate(${beside ? i * (shipW + gap) : 0},${beside ? 0 : i * (high + 12)})`)
  ships.append('text').attr('class', 'strong').style('font-size', '13px').attr('y', 12).text((p) => PHASES[p])
  ships.append('text').attr('class', 'soft').attr('y', 28).text((p) => `${rows.find((d) => d.phase === p).total} pieces placed by robots`)
  const deck = ships.append('g').attr('transform', 'translate(0,42)')
  deck.append('rect').attr('x', flap + 3).attr('y', flap + 3).attr('width', shipW - flap - 3).attr('height', shipH - 2 * flap - 6).attr('rx', 4)
    .attr('fill', C.faint).attr('stroke', C.axis)
  deck.append('text').attr('class', 'soft').attr('x', flap).attr('y', shipH + 14).text('Front')
  deck.append('text').attr('class', 'soft').attr('x', shipW).attr('y', shipH + 14).attr('text-anchor', 'end').text('Back')

  const cellW = (shipW - flap) * 0.24, middle = shipH / 2
  const place = (d) => {
    const [along, edge, s] = BAYS[d.bay]
    if (edge === 'front') return d.piece === 'hatch' ? { x: 0, y: middle + (s < 0 ? -48 : 2), w: flap, h: 46 } : { cx: flap + 8 + r, cy: middle + s * 25 }
    const cx = flap + along * (shipW - flap)
    return d.piece === 'hatch' ? { x: cx - cellW / 2, y: s < 0 ? 0 : shipH - flap, w: cellW, h: flap } : { cx, cy: s < 0 ? flap + 8 + r : shipH - flap - 8 - r }
  }
  const spots = deck.selectAll('g').data((p) => rows.filter((d) => d.phase === p).map((d) => ({ ...d, at: place(d) }))).join('g')
  spots.filter((d) => d.piece === 'hatch').append('rect').attr('x', (d) => d.at.x).attr('y', (d) => d.at.y).attr('width', (d) => d.at.w)
    .attr('height', (d) => d.at.h).attr('rx', 3).attr('fill', (d) => color(d.share))
  spots.filter((d) => d.piece === 'cargo').append('circle').attr('cx', (d) => d.at.cx).attr('cy', (d) => d.at.cy).attr('r', r)
    .attr('fill', (d) => (d.count ? color(d.share) : C.surface)).attr('stroke', C.axis)
  spots.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (d) => d.at.cx ?? d.at.x + d.at.w / 2)
    .attr('y', (d) => (d.at.cy ?? d.at.y + d.at.h / 2) + 4)
    .style('fill', (d) => (d.count ? inkOn(color(d.share)) : C.ink2)).text((d) => Math.round(100 * d.share))
  tip(spots, (d) => ({ title: `${d.piece === 'hatch' ? 'Panel' : 'Cargo'}, bay ${d.bay}`,
      rows: [['Share', fmt.pct(d.share), color(d.share)], ['Pieces placed here', `${d.count} of ${d.total}`]] }))
}

export function takeaway(rows) {
  const share = (phase, front) => d3.sum(rows.filter((d) => d.phase === phase && (BAYS[d.bay][1] === 'front') === front), (d) => d.share)
  const even = Object.values(BAYS).filter(([, edge]) => edge === 'front').length / Object.keys(BAYS).length
  return `The two front bays fill first: they get ${fmt.pct(share('sandstorm', true))} of the pieces placed on the ship in the sandstorm. After it they get ${fmt.pct(share('teleop', true))}. If all ${Object.keys(BAYS).length} bays got the same, the front two would have ${fmt.pct(even)}.`
}
