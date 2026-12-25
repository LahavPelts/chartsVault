import { d3, frame, yAxis, legend, refLine, tip, C, fmt } from '../../../lib/vault.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2024-10',
  title: 'Do more amp notes win matches?',
  question: 'How often did alliances win when they scored few or many notes in the amp?',
  form: 'Spinogram',
  family: 'relationship',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Central Illinois and Midwest regionals 2024, qualification matches with an official breakdown',
  shape: '[{ from, to, alliances, won, share }] one row per group of amp notes',
  read: 'The width of a column is the number of alliances in that group, the filled height is the share of them that won. A wide column is therefore more trustworthy than a narrow one. Amp notes are counted while driving, not in auto. Tied matches are left out.',
  adapt: 'Change AMOUNT to any number per alliance, and LIMITS to the first value of each group.',
}

const AMOUNT = (m) => m.tele_amp_notes
const LIMITS = [0, 2, 4, 6, 8]
const MANY = 4   // the takeaway compares alliances below and from this number

export function prepare({ official_breakdowns_wildstang }) {
  const played = official_breakdowns_wildstang.filter((m) => m.result !== 'T'), most = d3.max(played, AMOUNT)
  return LIMITS.map((from, i) => {
    const to = i < LIMITS.length - 1 ? LIMITS[i + 1] - 1 : most, group = played.filter((m) => AMOUNT(m) >= from && AMOUNT(m) <= to)
    const won = group.filter((m) => m.result === 'W').length
    return { from, to, alliances: group.length, won, share: won / group.length }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 14, left: 46, right: 10, bottom: 58 } }), gap = 4
  const total = d3.sum(rows, (d) => d.alliances), k = (f.w - gap * (rows.length - 1)) / total, y = d3.scaleLinear([0, 1], [f.h, 0])
  let at = 0
  const columns = rows.map((d) => { const c = { ...d, x: at, w: d.alliances * k }; at += c.w + gap; return c })

  legend(f, [{ label: 'Won', color: C.s1 }, { label: 'Lost', color: C.muted }])
  yAxis(f, y, { format: d3.format('.0%'), ticks: 5, grid: false })
  const g = f.g.append('g').selectAll('g').data(columns).join('g').attr('transform', (d) => `translate(${d.x},0)`)
  g.append('rect').attr('width', (d) => d.w).attr('height', (d) => y(d.share) - 1).attr('fill', C.muted).attr('opacity', 0.5)
  g.append('rect').attr('width', (d) => d.w).attr('y', (d) => y(d.share) + 1).attr('height', (d) => f.h - y(d.share) - 1).attr('fill', C.s1)
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (d) => d.w / 2).attr('y', (d) => y(d.share / 2) + 5).style('font-size', f.w < 500 ? '12px' : '15px').style('fill', 'var(--on-light)').text((d) => fmt.pct(d.share))
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (d) => d.w / 2).attr('y', f.h + 17).text((d) => (d.from === d.to ? d.from : `${d.from} to ${d.to}`))
  g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', (d) => d.w / 2).attr('y', f.h + 33).text((d) => (f.w < 500 ? d.alliances : `${d.alliances} alliances`))
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 52).attr('text-anchor', 'end').text(f.w < 500 ? 'Amp notes, and number of alliances' : 'Amp notes scored by the alliance')
  refLine(f, { y: 0.5, scale: y }).style('pointer-events', 'none')
  const hits = g.append('rect').attr('width', (d) => d.w).attr('height', f.h).attr('fill', 'transparent')
  tip(hits, (d) => { const r = rateInterval(d.won, d.alliances); return { title: `${d.from} to ${d.to} amp notes`, rows: [['Won', `${d.won} of ${d.alliances}`, C.s1], ['Likely range', `${fmt.pct(r.low)} to ${fmt.pct(r.high)}`]] } })
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.share), first = rows[0], last = rows.at(-1), rate = (list) => d3.sum(list, (d) => d.won) / d3.sum(list, (d) => d.alliances)
  const few = rows.filter((d) => d.to < MANY), many = rows.filter((d) => d.from >= MANY)
  const more = last.share <= best.share + 0.001 && best !== last ? ` Having more than ${best.to} did not raise that further.` : ''
  return `Alliances with ${MANY} or more amp notes won ${fmt.pct(rate(many))} of their matches, those with ${first.from} to ${few.at(-1).to} only ${fmt.pct(rate(few))}.${more} Strong alliances do many things well, so the amp is not the only reason.`
}
