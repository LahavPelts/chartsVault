import { d3, frame, xAxis, yAxis, refLine, roomFor, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-24',
  title: 'What goes together with winning?',
  question: 'When only one alliance does something, how often is it the one that wins?',
  form: 'Odds-ratio forest plot',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Seven events 2016, 669 qualification matches',
  shape: '[{ feat, won, lost, odds, low, high }] one row per feat, strongest first',
  read: 'Each row uses only matches where one alliance did this and the other did not. The dot is wins for every loss, which statisticians call the odds ratio: 5 means five wins for one loss, and 1 means no help at all. The line is the 95% range: where the true number most likely is. Each step on the scale doubles. Strong alliances do many things well, so this shows what goes with winning, not what causes it.',
  adapt: 'Write any yes/no test in FEATS. A long line means too few matches to be sure. A test that never won or never lost is left out.',
}

const EVENTS = ['2016ista', '2016wasno', '2016cama', '2016cada', '2016casj', '2016hop', '2016new']
const robotsAtTower = (m) => m.challenge_points / 5 + m.scale_points / 15
const FEATS = {
  'Captured the tower': (m) => m.rp2 === 1,
  'Scored 5 or more boulders': (m) => m.boulders >= 5,
  'Breached the defenses': (m) => m.rp1 === 1,
  'All 3 robots at the tower at the end': (m) => robotsAtTower(m) >= 3,
  'High goal in auto': (m) => m.auto_high_boulders >= 1,
  'A robot scaled the tower': (m) => m.scale_points > 0,
  '2 or more robots crossed in auto': (m) => m.auto_crossing_points >= 20,
  'Damaged all 5 defenses': (m) => m.defenses >= 10,
}

export function prepare({ matches }) {
  const games = [...groupBy(matches.filter((m) => EVENTS.includes(m.event) && m.level === 'qm'), (m) => `${m.event} ${m.match}`).values()]
  const rows = Object.entries(FEATS).map(([feat, test]) => {
    const did = games.filter(([a, b]) => test(a) !== test(b)).map((g) => g.find(test).result)
    const won = did.filter((r) => r === 'W').length, lost = did.filter((r) => r === 'L').length
    const odds = won / lost, spread = Math.exp(1.96 * Math.sqrt(1 / won + 1 / lost))   // the range is even on a log scale
    return { feat, won, lost, odds, low: odds / spread, high: odds * spread }
  })
  return d3.sort(rows.filter((d) => d.won && d.lost), (d) => -d.odds)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 560, step = small ? 52 : 40
  const f = frame(el, { height: rows.length * step + 74, margin: { top: 26, left: small ? 12 : roomFor(rows.map((d) => d.feat), { size: 12.5 }), right: small ? 12 : 112, bottom: 48 } })
  const x = d3.scaleLog([Math.min(0.7, d3.min(rows, (d) => d.low)), d3.max(rows, (d) => d.high) * 1.05], [0, f.w])
  const y = d3.scaleBand(rows.map((d) => d.feat), [0, f.h]), mid = (d) => y(d.feat) + y.bandwidth() * (small ? 0.77 : 0.5)

  xAxis(f, x, { label: 'Wins for every loss', values: d3.range(-3, 8).map((p) => 2 ** p).filter((v) => v >= x.domain()[0] && v <= x.domain()[1]), format: fmt.auto, grid: true })
  if (!small) yAxis(f, y)
  refLine(f, { x: 1, scale: x, label: '' })
  f.g.append('text').attr('class', 'soft').attr('x', x(1) - 4).attr('y', -10).text('No help')
  const g = f.g.append('g').selectAll('g').data(rows).join('g')
  g.append('rect').attr('width', f.w).attr('y', (d) => y(d.feat)).attr('height', y.bandwidth()).attr('fill', 'transparent')
  g.append('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.high)).attr('y1', mid).attr('y2', mid).attr('stroke', C.s1).attr('stroke-width', 3).attr('stroke-linecap', 'round').attr('opacity', 0.45)
  g.append('circle').attr('cx', (d) => x(d.odds)).attr('cy', mid).attr('r', 6.5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  g.append('text').attr('class', 'strong halo').attr('x', (d) => x(d.odds)).attr('y', (d) => mid(d) - 10).attr('text-anchor', 'middle').text((d) => fmt.one(d.odds))
  tip(g, (d) => ({ title: d.feat, rows: [['Won', `${d.won} matches`], ['Lost', `${d.lost} matches`], ['Wins for every loss', fmt.one(d.odds)], ['95% range', `${fmt.one(d.low)} to ${fmt.one(d.high)}`]] }))
  const record = (d) => `${d.won} won, ${d.lost} lost`
  if (small) f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo').attr('x', 2).attr('y', (d) => y(d.feat) + 12).text((d) => d.feat)
  else f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'soft').attr('x', f.w + 12).attr('y', (d) => mid(d) + 4).text(record)
}

export function takeaway(rows) {
  const a = rows[0], z = rows.at(-1)
  return `“${a.feat}” comes first: when only one alliance did it, that alliance won ${a.won} matches and lost ${a.lost}, about ${fmt.int(a.odds)} wins for every loss. “${z.feat}” comes last of the ${rows.length}, but still with ${fmt.one(z.odds)} wins for every loss.`
}
