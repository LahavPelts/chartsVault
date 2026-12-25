import { d3, frame, xAxis, yAxis, legend, labelPoints, nearest, C, cat, fmt } from '../../../lib/vault.js'
import { groupBy, dropMissing } from '../../../lib/data.js'
import { mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2016-19',
  title: 'Shooter, crosser or both?',
  question: 'Which robots score boulders, which cross defenses, and which do both?',
  form: 'Labelled scatter',
  family: 'relationship',
  data: 'scouting_citrus1678.csv',
  scope: 'Hopper Division 2016, all 75 robots, qualification matches',
  shape: '[{ team, crossings, boulders, matches, type }] one row per robot, averages per match',
  read: 'Each dot is one robot. Further right means more crossings (driving over a defense), higher means more boulders scored. Coloured robots are in the top quarter of the event for that job. Counted by scouts, who miss a few actions, so real numbers are slightly higher.',
  adapt: 'Put any two jobs on the axes, for example cycles and climb points. Change LABELS to name more or fewer robots.',
}

const EVENT = '2016hop'
const LABELS = 6   // names per job: the best at crossing and the best at scoring
const TYPES = ['Shooter', 'Crosser', 'Both']

export function prepare({ scouting_citrus1678 }) {
  const seen = dropMissing(scouting_citrus1678.filter((r) => r.event === EVENT), ['tele_high_made'])
  const robots = [...groupBy(seen, 'team')].map(([team, g]) => ({
    team, matches: g.length,
    crossings: mean(g.map((r) => r.auto_cross_success + r.tele_cross_success)),
    boulders: mean(g.map((r) => r.auto_high_made + r.auto_low_made + r.tele_high_made + r.tele_low_made)),
  }))
  const highX = quantile(robots.map((r) => r.crossings), 0.75), highY = quantile(robots.map((r) => r.boulders), 0.75)
  return robots.map((r) => {
    const cross = r.crossings > highX, shoot = r.boulders > highY
    return { ...r, type: cross && shoot ? 'Both' : cross ? 'Crosser' : shoot ? 'Shooter' : 'Neither' }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 26, left: 40, right: 24 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.crossings)], [0, f.w]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.boulders)], [f.h, 0]).nice()
  const color = cat(TYPES), r = f.w < 480 ? 4 : 6, px = (d) => x(d.crossings), py = (d) => y(d.boulders)

  legend(f, [...TYPES.map((t) => ({ label: t, color: color(t), shape: 'dot' })), { label: 'Other robots', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Crossings per match', grid: true })
  yAxis(f, y, { label: 'Boulders scored per match' }).select('.axis-label').attr('y', -12)
  f.g.append('g').selectAll('circle').data(d3.sort(rows, (d) => TYPES.indexOf(d.type))).join('circle')
    .attr('cx', px).attr('cy', py).attr('r', r).attr('fill', (d) => color(d.type)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const best = (key) => d3.sort(rows, (d) => -d[key]).slice(0, LABELS)
  labelPoints(f, [...new Set(best('boulders').flatMap((d, i) => [d, best('crossings')[i]]))], { x: px, y: py, r, text: (d) => d.team, avoid: rows })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: `Team ${d.team}`, rows: [['Crossings per match', fmt.one(d.crossings)], ['Boulders per match', fmt.one(d.boulders)], ['Matches scouted', d.matches]] }))
}

export function takeaway(rows) {
  const n = (type) => rows.filter((d) => d.type === type).length
  const lead = d3.greatest(rows, (d) => d.crossings), pure = d3.greatest(rows.filter((d) => d.type === 'Crosser'), (d) => d.crossings)
  const extra = pure ? ` ${pure.team} is the best pure crosser: ${fmt.one(pure.crossings)} crossings and ${fmt.auto(pure.boulders)} boulders a match.` : ''
  return `${n('Both')} robots are in the top quarter for both jobs, ${n('Shooter')} only for boulders and ${n('Crosser')} only for crossings. ${lead.team} crosses most, ${fmt.one(lead.crossings)} times a match, and adds ${fmt.one(lead.boulders)} boulders.${extra}`
}
