import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2016-38',
  title: 'What was this event like, in six numbers?',
  question: 'How big, how high-scoring and how close was one regional?',
  form: 'Number tiles',
  family: 'cards',
  data: 'matches.csv',
  scope: 'Central Valley Regional 2016, 82 qualification and 17 playoff matches',
  shape: '[{ label, value, note, kind, parts, unit }] one row per tile',
  read: 'Each tile has one number, a small picture and a sentence. The picture puts the number in its place: in the bars the coloured part is the share, in the columns it is where the number falls among all matches. A breach means at least four of the five defenses were damaged. A capture means the tower was beaten and all three robots were at it. Official results.',
  adapt: 'Change EVENT for your own event. A tile is one line in prepare(): a label, a value, a note, and the parts of its little picture.',
}

const EVENT = '2016cama', BIN = 15   // points per column in the small score pictures

/** Counts values in equal steps and marks the columns that the number talks about. */
function columns(values, step, marked, unit) {
  const count = d3.rollup(values, (g) => g.length, (v) => Math.floor(v / step))
  return d3.range(0, d3.max(count.keys()) + 1).map((i) => ({ label: `${i * step} to ${(i + 1) * step - 1} points`, n: count.get(i) ?? 0, on: marked(i), unit }))
}

export function prepare({ matches }) {
  const rows = matches.filter((m) => m.event === EVENT), games = rows.filter((m) => m.alliance === 'red'), quals = rows.filter((m) => m.level === 'qm'), scores = quals.map((m) => m.score)
  const average = d3.mean(scores), top = d3.greatest(rows, (m) => m.score), playoffs = games.length - quals.length / 2
  const share = (column, name) => {
    const n = d3.sum(quals, (m) => m[column])
    const parts = [{ label: `With a ${name}`, n, on: true, unit: 'alliances' }, { label: `Without a ${name}`, n: quals.length - n, on: false, unit: 'alliances' }]
    return { value: fmt.pct(n / quals.length), n, parts }
  }
  const breach = share('rp1', 'breach'), capture = share('rp2', 'capture')
  const margins = games.map((m) => Math.abs(m.score - m.opp_score)), closest = d3.min(margins), same = margins.filter((v) => v === closest).length
  return [
    { label: 'Matches played', value: String(games.length), note: `${games.length - playoffs} qualification, ${playoffs} playoff`, kind: 'share', parts: [{ label: 'Qualification', n: games.length - playoffs, on: true, unit: 'matches' }, { label: 'Playoffs', n: playoffs, on: false, unit: 'matches' }] },
    { label: 'Average score', value: fmt.int(average), note: `in qualification, ${fmt.int(d3.mean(rows.filter((m) => m.level !== 'qm'), (m) => m.score))} in the playoffs`, kind: 'columns', parts: columns(scores, BIN, (i) => i === Math.floor(average / BIN), 'scores') },
    { label: 'Highest score', value: String(top.score), note: `${top.level === 'qm' ? 'qualification' : 'playoffs'}: ${[top.team1, top.team2, top.team3].join(', ')}`, kind: 'columns', parts: columns(rows.map((m) => m.score), BIN, (i) => i === Math.floor(top.score / BIN), 'scores') },
    { label: 'Breach rate', value: breach.value, note: `${breach.n} of ${quals.length} qualification alliances`, kind: 'share', parts: breach.parts },
    { label: 'Capture rate', value: capture.value, note: `${capture.n} of ${quals.length} qualification alliances`, kind: 'share', parts: capture.parts },
    { label: 'Closest match', value: closest ? `${closest}` : 'Tie', note: closest ? `points apart, in ${same} ${same === 1 ? 'match' : 'matches'}` : `${same} ${same === 1 ? 'match' : 'matches'} ended level`, kind: 'columns', parts: columns(margins, 5, (i) => i === Math.floor(closest / 5), 'matches') },
  ]
}

export function draw(el, rows) {
  const root = panel(el), across = el.clientWidth < 520 ? 2 : 3, w = 200, h = 34
  const tile = root.append('div').style('display', 'grid').style('grid-template-columns', `repeat(${across}, minmax(0, 1fr))`).style('gap', '10px')
    .selectAll('div').data(rows).join('div').attr('class', 'mark').style('background', 'var(--faint)').style('border-radius', '6px').style('padding', across === 2 ? '12px' : '16px 18px')
  tile.append('div').style('color', 'var(--ink-2)').style('font-weight', 600).style('font-size', '13px').text((d) => d.label)
  tile.append('div').style('font-size', across === 2 ? '36px' : '46px').style('font-weight', 700).style('line-height', 1.15).style('letter-spacing', '-0.02em').text((d) => d.value)

  const pic = tile.append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', '100%').attr('height', h).attr('preserveAspectRatio', 'none').style('margin', '6px 0 10px')
  const marks = pic.selectAll('rect').data((d) => {
    const total = d3.sum(d.parts, (p) => p.n), most = d3.max(d.parts, (p) => p.n), bw = w / d.parts.length
    let at = 0
    return d.parts.map((p, i) => {
      if (d.kind === 'columns') return { ...p, x: i * bw, w: bw - 2, h: p.n ? Math.max(2, (p.n / most) * h) : 0, y: h }
      const box = { ...p, x: at, w: Math.max(1, (p.n / total) * w - 1), h: 14, y: 24 }
      at += (p.n / total) * w
      return box
    })
  }).join('rect').attr('x', (p) => p.x).attr('y', (p) => p.y - p.h).attr('width', (p) => p.w).attr('height', (p) => p.h).attr('fill', (p) => (p.on ? C.s1 : C.muted))
  tile.append('div').style('min-height', across === 2 ? '2.7em' : '0').text((d) => d.note)
  tip(marks, (p) => ({ title: p.label, rows: [[p.unit[0].toUpperCase() + p.unit.slice(1), p.n]] }))
}

export function takeaway(rows) {
  const v = Object.fromEntries(rows.map((d) => [d.label, d]))
  const [breach, capture] = ['Breach rate', 'Capture rate'].map((k) => d3.sum(v[k].parts.filter((p) => p.on), (p) => p.n))
  return `A breach was ${fmt.int(breach / capture)} times as common as a capture: ${v['Breach rate'].value} of alliances against ${v['Capture rate'].value}. The highest score, ${v['Highest score'].value}, was ${fmt.one(v['Highest score'].value / v['Average score'].value)} times the average in qualification.`
}
