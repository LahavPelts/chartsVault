import { d3, panel, legend, tip, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-40',
  title: 'Who are we playing with?',
  question: 'What does each robot of one playoff alliance do best, and what can all three do together?',
  form: 'Alliance card',
  family: 'cards',
  data: ['scouting_wildstang.csv', 'teams.csv', 'matches.csv'],
  scope: 'Newton division 2024, one playoff alliance described from its robots’ 10 qualification matches each',
  shape: '[{ team, name, matches, role, roleMatches, climbs, trap, accuracy, stats: [{ label, value, average, most }], record }] one row per robot',
  read: 'One column per robot. The role is the job scouts saw most often, with the number of matches below it: a feeder passes notes to partners, a cleanup robot scores the notes that lie near the goals, a cycler drives the whole field. Bars show notes per match, counted by scouts; the thin line is the average robot of the event. The box below adds the three robots together. They will share the notes on the field, so expect less than the sum.',
  adapt: 'Set TEAM to any robot that played in the playoffs, or fill the list of partners by hand before a match. Change STATS to the actions of next season.',
}

const EVENT = '2024new', TEAM = 1323          // the card shows the whole playoff alliance of this team
const STATS = {
  'Auto notes': (r) => r.auto_speaker_made + r.auto_amp_made,
  'Speaker': (r) => r.tele_speaker_made,
  'Amp': (r) => r.tele_amp_made,
  'Passes': (r) => r.passes,
}
const JOBS = {
  feeder: ['Feeder', (d) => `Sends ${fmt.one(d.get('Passes'))} notes a match to partners and still scores ${fmt.one(d.goals)}.`],
  cleanup: ['Cleanup', (d) => `Picks up notes near the goals and scores ${fmt.one(d.goals)} a match.`],
  cycler: ['Cycler', (d) => `Drives the whole field and scores ${fmt.one(d.goals)} a match.`],
}

export function prepare({ scouting_wildstang, teams, matches }) {
  const played = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), playoffs = matches.filter((m) => m.event === EVENT && m.level !== 'qm' && [m.team1, m.team2, m.team3].includes(TEAM))
  const members = [playoffs[0].team1, playoffs[0].team2, playoffs[0].team3], perTeam = d3.rollups(played, (g) => g, (r) => r.team).map((d) => d[1])
  const rows = members.map((team) => {
    const own = played.filter((r) => r.team === team), stats = Object.entries(STATS).map(([label, f]) => ({ label, value: mean(own.map(f)), average: mean(played.map(f)), most: d3.max(perTeam, (g) => mean(g.map(f))) }))
    const [role, seen] = d3.greatest(d3.rollups(own.filter((r) => JOBS[r.role]), (g) => g.length, (r) => r.role), (d) => d[1]), made = d3.sum(own, (r) => r.tele_speaker_made)
    return {
      team, name: teams.find((t) => t.event === EVENT && t.team === team).name, matches: own.length, role, roleMatches: seen, stats, climbs: own.filter((r) => r.endgame === 'climbed').length,
      trap: own.filter((r) => r.trap_made > 0).length, accuracy: made / (made + d3.sum(own, (r) => r.tele_speaker_missed)), record: `${playoffs.filter((m) => m.result === 'W').length} of ${playoffs.length}`,
    }
  })
  return d3.sort(rows, (d) => -d3.sum(d.stats, (s) => s.value))
}

const value = (d, label) => d.stats.find((s) => s.label === label).value
const oftenTraps = (d) => d.trap * 2 >= d.matches     // a robot counts on the trap if it scored there in half of its matches
const goals = (d) => value(d, 'Speaker') + value(d, 'Amp')
const together = (rows) => ({ notes: d3.sum(rows, goals), auto: d3.sum(rows, (d) => value(d, 'Auto notes')), climbs: d3.sum(rows, (d) => d.climbs / d.matches), late: d3.least(rows, (d) => d.climbs / d.matches), trappers: rows.filter(oftenTraps).map((d) => d.team) })

export function draw(el, rows) {
  const root = panel(el), small = el.clientWidth < 600, soft = 'var(--ink-2)'
  legend({ head: root.append('div').attr('class', 'vc-head') }, [{ label: 'Notes per match', color: C.s1 }, { label: 'Average robot at the event', color: C.ink, shape: 'line' }])
  const grid = root.append('div').style('display', 'grid').style('grid-template-columns', 'repeat(auto-fit, minmax(190px, 1fr))').style('gap', '10px')
  const card = grid.selectAll('div').data(rows).join('div').style('border', '1px solid var(--axis)').style('border-radius', '6px').style('padding', small ? '10px 13px' : '13px 15px 14px')
  const top = card.append('div').style('display', 'flex').style('justify-content', 'space-between').style('align-items', 'baseline')
  top.append('strong').style('font-size', '27px').style('line-height', 1.1).text((d) => d.team)
  top.append('span').style('font-weight', 650).style('font-size', '14px').text((d) => JOBS[d.role][0])
  const under = card.append('div').style('display', 'flex').style('justify-content', 'space-between').style('color', soft)
  under.append('span').text((d) => d.name)
  under.append('span').text((d) => `in ${d.roleMatches} of ${d.matches}`)
  card.append('p').style('margin', small ? '6px 0' : '9px 0 11px').style('font-size', '13px').style('line-height', 1.4).style('min-height', small ? null : '54px')
    .text((d) => JOBS[d.role][1]({ goals: goals(d), get: (label) => value(d, label) }) + (oftenTraps(d) ? ` Scores in the trap in ${d.trap} of ${d.matches} matches.` : ''))

  const line = card.selectAll('.stat').data((d) => d.stats.map((s) => ({ ...s, team: d.team }))).join('div').attr('class', 'stat').style('display', 'grid').style('grid-template-columns', '66px 1fr 32px').style('align-items', 'center').style('gap', '6px').style('padding', small ? '1px 0' : '3px 0')
  line.append('span').text((s) => s.label)
  const track = line.append('div').style('position', 'relative').style('height', '10px').style('background', 'var(--faint)').style('border-radius', '2px')
  track.append('div').attr('class', 'mark').style('width', (s) => `${(100 * s.value) / s.most}%`).style('height', '100%').style('background', C.s1).style('border-radius', '2px')
  track.append('div').attr('class', 'mark').style('position', 'absolute').style('top', '-3px').style('bottom', '-3px').style('left', (s) => `${(100 * s.average) / s.most}%`).style('width', '2px').style('background', C.ink).style('box-shadow', '0 0 0 1.5px var(--surface)')
  line.append('strong').style('text-align', 'right').text((s) => fmt.one(s.value))
  tip(line, (s) => ({ title: `${s.team}: ${s.label.toLowerCase()} per match`, rows: [['This robot', fmt.one(s.value), C.s1], ['Average robot', fmt.one(s.average)], ['Best robot at the event', fmt.one(s.most)]] }))

  const climb = card.append('div').style('display', 'flex').style('justify-content', 'space-between').style('align-items', 'center').style('margin-top', small ? '5px' : '8px').style('padding-top', small ? '6px' : '9px').style('border-top', '1px solid var(--grid)')
  climb.append('span').text('Climbs')
  climb.append('span').style('display', 'flex').style('gap', small ? '3px' : '2px').selectAll('i').data((d) => d3.range(d.matches).map((i) => i < d.climbs)).join('i').attr('class', 'mark').style('width', small ? '9px' : '8px').style('height', small ? '9px' : '8px').style('border-radius', '50%').style('box-sizing', 'border-box')
    .style('background', (on) => (on ? C.s1 : 'none')).style('border', (on) => `1.5px solid ${on ? C.s1 : C.muted}`)
  climb.append('strong').text((d) => `${d.climbs} of ${d.matches}`)

  const sum = together(rows), box = root.append('div').style('margin-top', '10px').style('padding', '14px 16px').style('background', 'var(--faint)').style('border-radius', '6px').style('display', 'flex').style('flex-wrap', 'wrap').style('gap', '14px')
  const fact = box.selectAll('div').data([[fmt.one(sum.auto), 'notes in auto, added up'], [fmt.one(sum.notes), 'notes in teleop, added up'], [fmt.one(sum.climbs), 'robots climb in an average match']]).join('div').style('flex', '1 1 85px')
  fact.append('div').style('font-size', '25px').style('font-weight', 700).style('line-height', 1.15).text((d) => d[0])
  fact.append('div').style('color', soft).text((d) => d[1])
  const plan = box.append('div').style('flex', '3 1 280px')
  plan.append('strong').style('font-size', '14px').text('Plan')
  plan.append('div').style('margin-top', '3px').style('font-size', '13px').style('line-height', 1.4).text(planFor(sum))
}

const planFor = ({ late, trappers }) => `Keep a chain free for ${late.team} and start that climb early: it worked in ${late.climbs} of ${late.matches} matches.${trappers.length ? ` ${new Intl.ListFormat('en-GB').format(trappers.map(String))} can score in the trap at ${trappers.length > 1 ? 'their own chains' : 'its own chain'}.` : ''}`

export function takeaway(rows) {
  const sum = together(rows), lead = d3.greatest(rows, goals), feeder = d3.greatest(rows, (d) => value(d, 'Passes'))
  return `Together they scored ${fmt.one(sum.notes)} teleop notes a match in qualification, ${fmt.one(goals(lead))} of them by ${lead.team}, while ${feeder.team} passed the most (${fmt.one(value(feeder, 'Passes'))}). As an alliance they won ${rows[0].record} playoff matches in this division.`
}
