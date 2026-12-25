import { d3, panel, tip, alliance as paint, C, fmt } from '../../../lib/vault.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2023-39',
  title: 'What must the drivers know in one minute?',
  question: 'What does each opponent do well, where do they leave room, and when do they go to the charge station?',
  form: 'Drive-team cheat sheet',
  family: 'cards',
  data: ['scouting_phoenix5654.csv', 'matches.csv'],
  scope: 'Israel district championship 2023, final 1, from the scouted qualification matches of the three opponents',
  shape: '[{ team, alliance, matches, pieces, best, rare, balanced, leaves, defended, threat }] one row per opponent',
  read: 'One line per opponent, for the last minute before the match. Pieces are cones and cubes in teleop, counted by scouts, who caught about 93% of them at this event. "Balanced" means the robot ended on a level charge station. The time is when it usually leaves for the charge station: the middle value of the matches where scouts wrote it down. The warning sign marks the robot that places most pieces, auto and teleop together.',
  adapt: 'Set MATCH, TITLE and US to your next match. Swap ZONES and the endgame for the jobs of the new game, and keep every line to a few words.',
}

const EVENT = '2023iscmp', MATCH = 'f1m1', TITLE = 'Final 1', US = 'blue'
const ZONES = { high: 'top row', mid: 'middle row', low: 'bottom row' }

export function prepare({ scouting_phoenix5654, matches }) {
  const them = matches.find((m) => m.event === EVENT && m.match === MATCH && m.alliance !== US)
  const robots = [them.team1, them.team2, them.team3].map((team) => {
    const own = scouting_phoenix5654.filter((r) => r.event === EVENT && r.team === team)
    const zones = Object.entries(ZONES).map(([key, name]) => ({ name, value: d3.mean(own, (r) => r[`tele_${key}_cones`] + r[`tele_${key}_cubes`]) })).sort((a, b) => b.value - a.value)
    return {
      team, alliance: them.alliance, matches: own.length, pieces: d3.mean(own, (r) => r.tele_pieces), auto: d3.mean(own, (r) => r.auto_pieces), best: zones[0], rare: zones.at(-1),
      balanced: own.filter((r) => r.endgame === 'engaged').length, leaves: median(own.map((r) => r.endgame_start_seconds_left)),
      defended: own.filter((r) => String(r.role).includes('defender')).length,
    }
  })
  const threat = d3.greatest(robots, (d) => d.pieces + d.auto)
  return robots.map((d) => ({ ...d, threat: d === threat })).sort((a, b) => b.pieces + b.auto - (a.pieces + a.auto))
}

export function draw(el, rows) {
  const root = panel(el), phone = (el.clientWidth || 720) < 560
  const head = root.append('div').style('display', 'flex').style('justify-content', 'space-between').style('align-items', 'baseline').style('gap', '12px')
    .style('padding', '0 0 8px').style('border-bottom', `2px solid ${C.ink}`)
  head.append('div').style('font-size', '20px').style('font-weight', 700).text(TITLE)
  head.append('div').style('color', C.ink2).style('font-size', '13px').text(`We are ${US}. Against us:`)

  const line = root.selectAll('section').data(rows).join('section').style('display', 'grid').style('grid-template-columns', phone ? '1fr 1fr' : '132px 1fr 1fr 1fr')
    .style('gap', phone ? '12px 14px' : '20px')
    .style('padding', phone ? '14px 0' : '18px 0').style('border-bottom', `1px solid ${C.axis}`)
  const who = line.append('div').style('border-left', (d) => `6px solid ${paint(d.alliance)}`).style('padding-left', '10px').style('grid-column', phone ? '1 / -1' : null)
  who.append('div').style('font-size', '26px').style('font-weight', 700).style('line-height', '1.1').text((d) => d.team)
  who.append('div').style('color', C.ink2).style('margin-top', '3px').text((d) => (d.defended ? `Played defense in ${d.defended} of ${d.matches}` : 'No defense seen'))
  const flag = who.filter((d) => d.threat).append('div').style('display', 'inline-flex').style('align-items', 'center').style('gap', '5px').style('margin-top', '6px')
    .style('font-weight', 650)
  flag.append('svg').attr('width', 17).attr('height', 15).attr('viewBox', '0 0 17 15').append('path')
    .attr('d', 'M8.5,0.5L16.5,14.5H0.5ZM7.7,5h1.6v5h-1.6zM7.7,11.2h1.6v1.6h-1.6z').attr('fill', C.warn).attr('fill-rule', 'evenodd')
  flag.append('span').text('Biggest threat')

  const fact = (label, big, small) => {
    const box = line.append('div').attr('class', 'mark')
    box.append('div').style('color', C.ink2).style('font-weight', 600).text(label)
    box.append('div').style('font-size', '17px').style('font-weight', 650).style('margin', '2px 0').text(big)
    box.append('div').style('color', C.ink2).text(small)
    return box
  }
  fact('Strong at', (d) => `${d.best.name[0].toUpperCase()}${d.best.name.slice(1)}`, (d) => `${fmt.one(d.best.value)} of ${fmt.one(d.pieces)} pieces a match, plus ${fmt.one(d.auto)} in auto`)
  fact('Leaves room in', (d) => `${d.rare.name[0].toUpperCase()}${d.rare.name.slice(1)}`, (d) => `only ${fmt.one(d.rare.value)} pieces a match`)
  fact('Goes to charge station', (d) => `${fmt.int(d.leaves)} seconds left`, (d) => `balanced in ${d.balanced} of ${d.matches} matches`).style('grid-column', phone ? '1 / -1' : null)
  tip(line, (d) => ({
    title: `${d.team}, ${d.matches} scouted matches`,
    rows: [['Pieces in teleop', fmt.one(d.pieces)], ['Pieces in auto', fmt.one(d.auto)], ['Balanced at the end', `${d.balanced} of ${d.matches}`], ['Played defense', `${d.defended} of ${d.matches}`]],
  }))
}

export function takeaway(rows) {
  const threat = rows.find((d) => d.threat), rare = d3.greatest(d3.rollups(rows, (g) => g.length, (d) => d.rare.name), (d) => d[1])
  const soon = d3.max(rows, (d) => d.leaves), first = rows.filter((d) => d.leaves === soon).map((d) => String(d.team))
  const gap = rare[1] === rows.length ? 'All of them leave' : `${rare[1]} of the ${rows.length} opponents leave${rare[1] === 1 ? 's' : ''}`
  return `Watch ${threat.team}: ${fmt.one(threat.pieces)} pieces a match in teleop and ${fmt.one(threat.auto)} in auto. ${gap} the ${rare[0]} mostly empty. ${new Intl.ListFormat('en').format(first)} ${first.length === 1 ? 'goes' : 'go'} to the charge station first, about ${fmt.int(soon)} seconds before the end.`
}
