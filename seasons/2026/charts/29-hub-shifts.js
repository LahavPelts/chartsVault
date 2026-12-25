import { d3, frame, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-29',
  title: 'How does the hub switch on and off?',
  question: 'When is each hub switched on, and how fast do alliances score while it is?',
  form: 'Hub shift diagram',
  family: 'field',
  data: 'matches.csv',
  scope: 'Daly division 2026, 125 qualification matches',
  shape: '[{ part, short, start, seconds, won: { on, fuel, rate }, lost: { on, fuel, rate }, matches }] one row per part of the match, in playing order',
  read: 'The middle is the match clock. The alliance that scored more fuel in auto is drawn above it, the other one below. In the four shifts only one hub is on at a time, and the alliance that won auto has to wait first. A bar is as wide as that part of the match is long and as high as the fuel scored per second, so its area is the fuel. Fuel in a hub that is off counts for nothing. Alliances that win auto are often stronger in general, so not every difference comes from the hub. Official scores, average per alliance.',
  adapt: 'Change EVENT. For another game with timed phases, list them in PARTS with the column that holds the points of each side, or null when that side cannot score.',
}

const EVENT = '2026dal'
const PARTS = [   // won and lost = the points column of the alliance that won or lost auto; null = its hub is off
  { part: 'Auto', short: 'Auto', seconds: 20, won: 'auto_fuel', lost: 'auto_fuel' },
  { part: 'Transition', short: 'Tr.', seconds: 10, won: 'transition_fuel', lost: 'transition_fuel' },
  { part: 'Shift 1', short: 'Shift 1', seconds: 25, won: null, lost: 'first_shift_fuel' },
  { part: 'Shift 2', short: 'Shift 2', seconds: 25, won: 'first_shift_fuel', lost: null },
  { part: 'Shift 3', short: 'Shift 3', seconds: 25, won: null, lost: 'second_shift_fuel' },
  { part: 'Shift 4', short: 'Shift 4', seconds: 25, won: 'second_shift_fuel', lost: null },
  { part: 'End game', short: 'End', seconds: 30, won: 'endgame_fuel', lost: 'endgame_fuel' },
]

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm' && m.auto_fuel !== null)
  const pairs = [...groupBy(played, 'match').values()].filter((g) => g.length === 2 && g[0].auto_fuel !== g[1].auto_fuel).map((g) => d3.sort(g, (m) => -m.auto_fuel))
  return PARTS.map(({ part, short, seconds, won, lost }, i) => {
    const side = (column, place) => { const fuel = column ? mean(pairs.map((g) => g[place][column])) : 0; return { on: Boolean(column), fuel, rate: fuel / seconds } }
    return { part, short, start: d3.sum(PARTS.slice(0, i), (p) => p.seconds), seconds, won: side(won, 0), lost: side(lost, 1), matches: pairs.length }
  })
}

const SIDES = [{ key: 'won', name: 'Won auto', color: C.s1 }, { key: 'lost', name: 'Lost auto', color: C.s2 }]

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 22, right: 4, bottom: 22, left: 4 } }), small = f.w < 500
  const lamp = 21, names = 38, [upper, lower] = SIDES.map((q) => d3.max(rows, (d) => d[q.key].rate)), room = f.h - 2 * lamp - names - 40
  const size = d3.scaleLinear([0, upper + lower], [0, room]), clock = [size(upper) + 20, size(upper) + 20 + 2 * lamp + names]   // the clock strip, top and bottom
  const x = d3.scaleLinear([0, rows.at(-1).start + rows.at(-1).seconds], [0, f.w])
  const cells = rows.flatMap((d) => SIDES.map((s, i) => ({ ...d, ...d[s.key], ...s, up: i === 0, x: x(d.start) + 1, w: x(d.seconds) - 2 })))
  legend(f, [...SIDES.map((s) => ({ label: `${s.name}, hub on`, color: s.color })), { label: 'hub off', color: C.faint }])

  const bars = f.g.append('g').selectAll('path').data(cells.filter((d) => d.on)).join('path').attr('fill', (d) => d.color)
    .attr('d', (d) => bar(d.x, d.up ? clock[0] - 2 - size(d.rate) : clock[1] + 2, d.w, size(d.rate), d.up ? 'up' : 'down'))
  const lamps = f.g.append('g').selectAll('rect').data(cells).join('rect').attr('x', (d) => d.x).attr('width', (d) => d.w)
    .attr('y', (d) => (d.up ? clock[0] : clock[1] - lamp)).attr('height', lamp).attr('fill', (d) => (d.on ? d.color : C.faint))
  const write = (data, cls, at, text, fill) => f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('text').data(data).join('text')
    .attr('class', cls).attr('x', (d) => x(d.start + d.seconds / 2)).attr('y', at).style('fill', fill ?? null).text(text)
  write(cells, 'strong', (d) => (d.up ? clock[0] : clock[1] - lamp) + 15, (d) => (d.on ? 'on' : 'off'), (d) => (d.on ? 'var(--on-light)' : 'var(--ink-2)'))
  write(cells.filter((d) => d.on), 'strong', (d) => (d.up ? clock[0] - size(d.rate) - 8 : clock[1] + size(d.rate) + 16), (d) => fmt.one(d.rate))
  write(rows, 'strong', clock[0] + lamp + 17, (d) => (small ? d.short : d.part))
  write(rows, 'soft', clock[0] + lamp + 31, (d) => `${d.seconds} s`)
  for (const [y, text] of [[-8, 'Fuel per second, alliance that won auto'], [f.h + 14, 'Fuel per second, alliance that lost auto']]) f.g.append('text').attr('class', 'soft').attr('x', 1).attr('y', y).text(text)
  for (const marks of [bars, lamps]) tip(marks, (d) => ({ title: `${d.part}: ${d.name.toLowerCase()}`, rows: d.on ? [['Fuel per second', fmt.one(d.rate), d.color], ['Fuel in this part', fmt.int(d.fuel)], ['Length', `${d.seconds} s`]] : [['Hub', 'off, no points'], ['Length', `${d.seconds} s`]] }))
}

export function takeaway(rows) {
  const by = Object.fromEntries(rows.map((d) => [d.part, d])), tr = by.Transition, first = by['Shift 2'].won, other = by['Shift 1'].lost
  return `In the transition, just before its hub goes off, the auto winner scores ${fmt.one(tr.won.rate)} fuel per second, the other side ${fmt.one(tr.lost.rate)}. In the first shift with its hub on, the auto winner scores ${fmt.int(first.fuel)} fuel; the other alliance scores ${fmt.int(other.fuel)} in its own.`
}
