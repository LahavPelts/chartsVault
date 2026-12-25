import { d3, frame, legend, bar, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'

export const meta = {
  id: '2025-29',
  title: 'Which teams almost never lost?',
  question: 'Who had the best win and loss records of the whole season?',
  form: 'Win-loss-tie spine',
  family: 'composition',
  data: 'season_teams.csv',
  scope: 'All of 2025, the 15 best records among teams with 30 matches or more, official results',
  shape: '[{ team, name, wins, losses, ties, played, share }] one row per team, best record first',
  read: 'The spine in the middle holds the ties. Losses grow to the left of it, wins to the right, and every match has the same width on both sides, so a longer row also means more matches. The numbers on the right are wins-losses-ties and the share won, where a tie counts as half a win. A win belongs to a whole alliance of three robots, so partners helped too.',
  adapt: 'Works for any season file with wins, losses and ties. Raise MIN_MATCHES to leave out teams that played only one event.',
}

const SHOW = 15, MIN_MATCHES = 30

export function prepare({ season_teams }) {
  const rows = season_teams.map(({ team, name, wins, losses, ties }) => {
    const played = wins + losses + ties
    return { team, name, wins, losses, ties, played, share: (wins + ties / 2) / played }
  })
  return top(rows.filter((d) => d.played >= MIN_MATCHES), SHOW, 'share')
}

const record = (d) => `${d.wins}-${d.losses}-${d.ties}`

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, name = (d) => (wide ? `${d.team} ${d.name}` : String(d.team))
  const f = frame(el, { height: 26 + rows.length * 26, margin: { top: 24, left: roomFor(rows.map(name)), right: 98, bottom: 2 } })
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.3), h = y.bandwidth()
  const most = (key) => d3.max(rows, (d) => d[key]), unit = (f.w - 14) / (most('losses') + most('wins') + most('ties'))
  const spine = Math.max(most('ties') * unit, 4) + 4, left = most('losses') * unit, right = left + spine

  legend(f, [{ label: 'Losses', color: C.s2 }, { label: 'Ties', color: C.ink2 }, { label: 'Wins', color: C.s1 }])
  f.g.append('rect').attr('x', left).attr('width', spine).attr('height', f.h).attr('fill', C.faint)
  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  row.append('path').attr('d', (d) => bar(left - d.losses * unit, 0, d.losses * unit, h, 'left')).attr('fill', C.s2)
  row.append('path').attr('d', (d) => bar(right, 0, d.wins * unit, h, 'right')).attr('fill', C.s1)
  row.filter((d) => d.ties).append('rect').attr('x', (d) => left + (spine - d.ties * unit) / 2).attr('width', (d) => d.ties * unit).attr('height', h).attr('fill', C.ink2)
  row.append('rect').attr('width', f.w).attr('height', h).attr('fill', 'transparent')
  row.append('text').attr('x', -10).attr('y', h / 2 + 4).attr('text-anchor', 'end').text(name)
  row.append('text').attr('class', 'soft').attr('x', f.w + 52).attr('y', h / 2 + 4).attr('text-anchor', 'end').text(record)
  row.append('text').attr('class', 'strong').attr('x', f.w + 94).attr('y', h / 2 + 4).attr('text-anchor', 'end').text((d) => fmt.pct(d.share))
  const head = f.g.append('g').selectAll('text').data([['Record', f.w + 52], ['Won', f.w + 94]]).join('text')
  head.attr('class', 'soft').attr('x', (d) => d[1]).attr('y', -9).attr('text-anchor', 'end').text((d) => d[0])
  tip(row, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Wins', d.wins, C.s1], ['Losses', d.losses, C.s2], ['Ties', d.ties, C.ink2], ['Share won', fmt.pct1(d.share)]] }))
}

export function takeaway(rows) {
  const [best] = rows, busy = d3.greatest(rows, (d) => d.played), times = (n) => (n === 1 ? 'once' : `${n} times`)
  const first = `${best.team} lost only ${times(best.losses)} in ${best.played} matches.`
  if (busy === best) return `${first} No other team here played more.`
  return `${first} ${busy.team} played the most matches here, ${busy.played}, and still won ${fmt.pct(busy.share)} of them.`
}
