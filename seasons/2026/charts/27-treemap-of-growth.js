import { d3, frame, rampLegend, tip, diverge, inkOn, textWidth, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2026-27',
  title: 'Where did scores grow most in spring?',
  question: 'In which parts of the FRC world were late events much stronger than early ones?',
  form: 'Treemap coloured by change',
  family: 'composition',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All regionals and district events of 2026, qualification matches; championships are left out',
  shape: '[{ region, matches, early, late, change, events }] one row per district or country; early and late are median scores, events is the smaller number of events in the two halves, change is late divided by early, minus 1',
  read: 'Every rectangle is a district or a country with regionals, and its size is the number of matches played there. Colour compares the typical score (median) of weeks 1 to 3 with the typical score of the weeks after that: teal means scores went up, orange means they went down, and stronger means more. Grey regions had events in only one half of the season. District championships and the FIRST Championship are not counted, because only the better teams play there. Partly the same teams got better, partly other teams played. Where one half has only a single event, such as in South Carolina, the change is less certain; the tooltip tells you.',
  adapt: 'Any size and any change per group works. For your own robot: size is points per match, colour is the change since the last event.',
}

const EARLY = 3, FEWEST = 40   // the last week of the first half; matches needed in each half
const SURE = 2   // events needed in each half before the takeaway names a region
const DISTRICTS = { fim: 'Michigan', ca: 'California', ne: 'New England', fit: 'Texas', fma: 'Mid-Atlantic', ont: 'Ontario', pnw: 'Pacific Northwest', fch: 'Chesapeake', fnc: 'North Carolina', pch: 'Georgia', win: 'Wisconsin', fin: 'Indiana', fsc: 'South Carolina', isr: 'Israel' }

export function prepare({ season_matches, events }) {
  const region = new Map(events.filter((e) => e.type === 'regional' || e.type === 'district').map((e) => [e.event, e.district ? DISTRICTS[e.district] ?? e.district : e.country === 'USA' ? 'US regionals' : e.country]))
  const played = season_matches.filter((m) => m.level === 'qm' && region.has(m.event) && m.red >= 0 && m.blue >= 0)
  const typical = (g) => (g.length >= FEWEST ? median(g.flatMap((m) => [m.red, m.blue])) : null)
  const rows = [...groupBy(played, (m) => region.get(m.event))].map(([name, g]) => {
    const early = typical(g.filter((m) => m.week <= EARLY)), late = typical(g.filter((m) => m.week > EARLY))
    return { region: name, matches: g.length, early, late, change: early && late ? late / early - 1 : null, events: Math.min(...[true, false].map((first) => new Set(g.filter((m) => (m.week <= EARLY) === first).map((m) => m.event)).size)) }
  })
  return d3.sort(rows, (d) => -d.matches)
}

const shown = (d) => (d.change === null ? 'one half only' : `${fmt.signed(d.change * 100, 0)}%`)

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 500, f = frame(el, { height: wide ? 460 : 520, margin: { top: 2, right: 2, bottom: 2, left: 2 } }), color = diverge([-0.6, 0, 0.6])
  const fill = (d) => (d.change === null ? C.muted : color(d.change))
  const boxes = d3.treemap().size([f.w, f.h]).paddingInner(2).round(true)(d3.hierarchy({ children: rows }).sum((d) => d.matches ?? 0)).leaves().map((q) => ({ ...q.data, x: q.x0, y: q.y0, w: q.x1 - q.x0, h: q.y1 - q.y0 }))
  rampLegend(f, color, { label: wide ? 'Late events compared with early ones' : 'Late against early', format: (v) => `${fmt.signed(v * 100, 0)}%` })

  const g = f.g.append('g').selectAll('g').data(boxes).join('g').attr('transform', (d) => `translate(${d.x},${d.y})`)
  const marks = g.append('rect').attr('width', (d) => d.w).attr('height', (d) => d.h).attr('rx', 2).attr('fill', fill)
  const ink = (d) => (d.change === null ? C.ink : inkOn(fill(d)))
  // the name breaks at a space or hyphen when that is the only way it fits; boxes that are still too small answer in the tooltip
  const size = (d) => (d.w > 130 && d.h > 90 ? 14 : d.w > 60 ? 11 : 10), words = (d) => (textWidth(d.region, size(d), 650) + 8 <= d.w ? [d.region] : d.region.split(/ |(?<=-)/))
  const fits = (d) => words(d).every((w) => textWidth(w, size(d), 650) + 6 <= d.w) && d.h >= (words(d).length + 1) * (size(d) + 4) + 4
  const label = g.filter(fits).append('text').style('fill', ink)
  label.selectAll('tspan').data((d) => [...words(d).map((text) => ({ text, d, weight: 650 })), { text: textWidth(shown(d), size(d)) + 6 <= d.w ? shown(d) : '', d, weight: 400 }]).join('tspan')
    .attr('x', (t) => (t.d.w > 90 ? 7 : 4)).attr('dy', (t, i) => (i ? size(t.d) + 4 : size(t.d) + 5)).style('font-size', (t) => size(t.d) + 'px')
      .style('font-weight', (t) => t.weight).text((t) => t.text)
  tip(marks, (d) => ({ title: d.region,
    rows: [['Matches', fmt.int(d.matches)], [`Typical score, weeks 1 to ${EARLY}`, d.early === null ? 'no events' : fmt.int(d.early)], ['Typical score, later', d.late === null ? 'no events' : fmt.int(d.late)], ['Change', shown(d)], ...(d.events === 1 ? [['Careful', 'one half has only 1 event']] : [])] }))
}

export function takeaway(rows) {
  const known = rows.filter((d) => d.change !== null), up = known.filter((d) => d.change > 0), most = d3.greatest(known.filter((d) => d.events >= SURE), (d) => d.change), big = rows[0]
  return `Scores went up in ${up.length} of ${known.length} regions that played in both halves of the season. Among those with at least ${SURE} events in each half, ${most.region} grew most: a typical score rose from ${fmt.int(most.early)} to ${fmt.int(most.late)}. ` +
    `In the biggest group, ${big.region}, the change was ${shown(big)}.`
}
