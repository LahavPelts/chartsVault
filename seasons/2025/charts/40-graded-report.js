import { d3, panel, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'
import { mean, percentRanks } from '../../../lib/stats.js'

export const meta = {
  id: '2025-40',
  title: 'What grades does this robot get?',
  question: 'What is this robot good at compared with everybody else at the event, and is it still improving?',
  form: 'Report card with grades',
  family: 'cards',
  data: ['scouting_spartronics.csv', 'teams.csv'],
  scope: 'Pacific Northwest district championship 2025, one robot compared with all 50',
  shape: '[{ team, name, subject, unit, average, field, percentile, robots, grade, matches, early, late }] one row per subject',
  read: 'A grade compares the robot with all others at the event, like marks in a class. The bar shows the share of robots it beats, and the short line is the middle of the field. The arrow compares the first half of its matches with the second half. Auto covers the first 15 seconds; the levels count coral from the rest of the match. The numbers were counted by scouts; when two scouts watched the same match, their counts are averaged. Climbs were only written down in some matches, so that grade rests on fewer of them.',
  adapt: 'Change TEAM to print a card for any robot you may play with. Rewrite SUBJECTS for next season and keep the rule in GRADES on the card.',
}

const EVENT = '2025pncmp', TEAM = 2046
const GRADES = [['A', 0.9, 'top 10%', 'var(--q8)'], ['B', 0.75, 'top 25%', 'var(--q6)'], ['C', 0.5, 'top half', 'var(--q4)'], ['D', 0, 'other half', 'var(--q2)']]   // letter, better than this share of robots
// name, unit, value of one scouting sheet (empty counts mean zero), smallest change that gets an arrow
const SUBJECTS = [
  ['Auto', 'coral per match', (r) => r.auto_coral, 0.4],
  ['Level 4', 'coral per match', (r) => r.tele_coral_l4 ?? 0, 0.5],
  ['Levels 1 to 3', 'coral per match', (r) => (r.tele_coral_l1 ?? 0) + (r.tele_coral_l2 ?? 0) + (r.tele_coral_l3 ?? 0), 1],
  ['Algae', 'scored per match', (r) => (r.auto_algae_processor ?? 0) + (r.auto_algae_net ?? 0) + (r.tele_algae_processor ?? 0) + (r.tele_algae_net ?? 0), 0.5],
  ['Deep climb', 'of its matches', (r) => (r.climb === null ? null : +(r.climb === 'deep')), 0.3],
]

export function prepare({ scouting_spartronics, teams }) {
  const robots = [...groupBy(scouting_spartronics.filter((r) => r.event === EVENT), 'team')], me = robots.findIndex(([team]) => team === TEAM)
  const { name } = teams.find((t) => t.event === EVENT && t.team === TEAM)
  return SUBJECTS.map(([subject, unit, value, step]) => {
    const perMatch = robots.map(([, g]) => sortBy([...groupBy(g, 'match')], (m) => matchOrder(m[0])).map(([, sheets]) => mean(sheets.map(value))).filter(Number.isFinite))
    const averages = perMatch.map(mean), percentile = percentRanks(averages)[me], own = perMatch[me], half = Math.ceil(own.length / 2)
    return { team: TEAM, name, subject, unit, average: averages[me], field: d3.median(averages), percentile, robots: robots.length, grade: GRADES.find((g) => percentile >= g[1])[0], matches: own.length, early: mean(own.slice(0, half)), late: mean(own.slice(half)), step }
  })
}

const share = (d) => d.unit === 'of its matches', number = (d, v) => (share(d) ? fmt.pct(v) : fmt.one(v)), unitOf = (d) => (share(d) ? `of ${d.matches} matches` : d.unit)
const list = (names) => new Intl.ListFormat('en').format(names)
const trend = (d) => (d.late - d.early >= d.step ? 1 : d.early - d.late >= d.step ? -1 : 0)
const sentence = (rows) => {
  const best = d3.greatest(rows, (d) => d.percentile), up = rows.filter((d) => trend(d) > 0).map((d) => d.subject.toLowerCase())
  const parts = [`best in ${best.subject.toLowerCase()}`, rows.every((d) => d.percentile >= 0.5) && 'in the top half in every subject', up.length && `still improving in ${list(up)}`]
  const text = list(parts.filter(Boolean))
  return `${text[0].toUpperCase()}${text.slice(1)}.`
}

export function draw(el, rows) {
  const root = panel(el), narrow = (el.clientWidth || 720) < 560, color = (letter) => GRADES.find((g) => g[0] === letter)[3], soft = (s) => s.style('color', 'var(--ink-2)')
  const card = root.append('div').style('border', '1px solid var(--axis)').style('border-radius', '8px').style('padding', narrow ? '14px 12px' : '18px 22px')
  const head = card.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('align-items', 'baseline').style('gap', '0 12px')
  head.append('span').style('font-size', '34px').style('font-weight', 700).style('line-height', 1.1).text(rows[0].team)
  head.append('span').style('font-size', '16px').text(rows[0].name)
  card.append('div').style('font-size', '14px').style('margin', '6px 0 14px').text(sentence(rows))

  const row = card.selectAll('div.subject').data(rows).join('div').attr('class', 'subject').style('display', 'grid').style('align-items', 'center')
    .style('gap', narrow ? '4px 12px' : '0 18px')
    .style('grid-template-columns', narrow ? '44px 1fr auto' : '48px minmax(0, 11fr) minmax(0, 11fr) minmax(0, 20fr) minmax(0, 13fr)')
      .style('padding', '10px 0').style('border-top', '1px solid var(--grid)')
  row.append('div').attr('class', 'mark').style('height', '44px').style('border-radius', '6px').style('display', 'grid').style('place-items', 'center')
    .style('font-size', '26px').style('font-weight', 700)
    .style('background', (d) => color(d.grade)).append('span').style('color', (d) => inkOn(color(d.grade))).text((d) => d.grade)
  const name = row.append('div')
  name.append('div').style('font-size', '15px').style('font-weight', 650).text((d) => d.subject)
  if (narrow) soft(name.append('div')).text((d) => `${number(d, d.average)} ${unitOf(d)}`)
  else {
    const value = row.append('div')
    value.append('div').style('font-size', '20px').style('font-weight', 650).style('line-height', 1.15).text((d) => number(d, d.average))
    soft(value.append('div')).text(unitOf)
    const scale = row.append('div'), track = scale.append('div').style('position', 'relative').style('height', '12px').style('border-radius', '3px')
      .style('background', 'var(--faint)')
    track.append('i').style('position', 'absolute').style('inset', '0 auto 0 0').style('border-radius', '3px').style('width', (d) => fmt.pct(d.percentile))
      .style('background', (d) => color(d.grade))
    track.append('i').style('position', 'absolute').style('left', '50%').style('top', '-3px').style('height', '18px').style('width', '2px').style('background', C.ink)
    soft(scale.append('div').style('margin-top', '5px')).text((d) => `better than ${fmt.pct(d.percentile)} of robots`)
  }
  const change = row.append('div').style('text-align', narrow ? 'right' : 'left'), WORDS = { 1: ['↑', 'improving'], 0: ['→', 'steady'], '-1': ['↓', 'slowing down'] }
  change.append('div').style('font-size', '14px').style('font-weight', 600).text((d) => WORDS[trend(d)].join(' '))
  soft(change.append('div')).text((d) => `from ${number(d, d.early)} to ${number(d, d.late)}`)
  tip(row, (d) => ({ title: `${d.subject}: ${d.grade}`,
    rows: [['This robot', number(d, d.average)], ['Middle of the field', number(d, d.field)], ['Better than', fmt.pct(d.percentile)], ['Matches scouted', d.matches]] }))

  const rule = soft(card.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('gap', '4px 14px')
    .style('border-top', '1px solid var(--axis)').style('padding-top', '10px'))
  rule.append('span').text(`Compared with ${rows[0].robots} robots:`)
  rule.selectAll('span.rule').data(GRADES).join('span').attr('class', 'rule').html((g) => `<b>${g[0]}</b> ${g[2]}`)
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.percentile), up = d3.greatest(rows.filter((d) => trend(d) > 0), (d) => (d.late - d.early) / d.step)
  const first = `${rows[0].team} gets its best grade, ${best.grade}, for ${best.subject.toLowerCase()}: ${number(best, best.average)} ${unitOf(best)}, better than ${fmt.pct(best.percentile)} of the robots.`
  return up ? `${first} Its biggest progress is ${up.subject.toLowerCase()}, from ${number(up, up.early)} to ${number(up, up.late)} during the event.` : first
}
