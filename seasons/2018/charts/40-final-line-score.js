import { d3, panel, tip, alliance } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2018-40',
  title: 'How was the final decided?',
  question: 'In which part of each match did the winning alliance pull ahead?',
  form: 'Scoreboard card',
  family: 'cards',
  data: 'matches.csv',
  scope: 'West Valley district final 2018, all three matches',
  shape: '[{ match, red: { teams, score, parts: { Auto: 33, ... } }, blue: { ... } }] one row per match',
  read: 'Read it like a baseball line score: one block per match, with the points of each part and the total. A filled total won the match. The tinted cell is where the winner gained the most on the other alliance. Fouls are points given to an alliance because the other one broke a rule. Official scores.',
  adapt: 'Set EVENT to any event with a final. PARTS lists the score columns.',
}

const EVENT = '2018waspo'
const PARTS = { Auto: 'auto', Teleop: 'teleop', Endgame: 'endgame', Fouls: 'foul' }

export function prepare({ matches }) {
  return [...groupBy(matches.filter((r) => r.event === EVENT && r.level === 'f'), 'match').values()].map((g, i) => {
    const side = (a) => { const r = g.find((q) => q.alliance === a); return { teams: [r.team1, r.team2, r.team3], score: r.score, parts: Object.fromEntries(Object.entries(PARTS).map(([name, c]) => [name, r[c]])) } }
    return { match: i + 1, red: side('red'), blue: side('blue') }
  })
}

const winnerOf = (m) => (m.red.score > m.blue.score ? 'red' : m.blue.score > m.red.score ? 'blue' : null)
const gain = (m, part) => { const w = winnerOf(m); return m[w].parts[part] - m[w === 'red' ? 'blue' : 'red'].parts[part] }
const decider = (m) => (winnerOf(m) ? d3.greatest(Object.keys(PARTS), (p) => gain(m, p)) : null)

export function draw(el, rows) {
  const box = panel(el), names = Object.keys(PARTS), wide = (el.clientWidth || 720) >= 640, SIDES = ['red', 'blue']
  const card = box.append('div').style('border', '1px solid var(--axis)').style('border-radius', '6px').style('overflow', 'hidden')

  // the series on top: teams and matches won
  const head = card.append('div').style('display', 'grid').style('grid-template-columns', '1fr auto 1fr').style('align-items', 'center').style('gap', '14px').style('padding', '16px 18px')
  const wins = (a) => rows.filter((m) => winnerOf(m) === a).length
  const team = (a) => {
    const d = head.append('div').style('text-align', a === 'red' ? 'left' : 'right')
    d.append('div').style('height', '5px').style('width', '46px').style('border-radius', '2px').style('background', alliance(a)).style('margin', a === 'red' ? '0 0 7px' : '0 0 7px auto')
    d.append('div').style('font-size', wide ? '17px' : '14px').style('font-weight', 650).text(a === 'red' ? 'Red alliance' : 'Blue alliance')
    d.append('div').style('color', 'var(--ink-2)').text(rows[0][a].teams.join(', '))
  }
  team('red')
  const series = head.append('div').style('text-align', 'center')
  series.append('div').style('font-size', wide ? '44px' : '34px').style('font-weight', 700).style('line-height', 1).style('font-variant-numeric', 'tabular-nums').text(`${wins('red')} : ${wins('blue')}`)
  series.append('div').style('color', 'var(--ink-2)').style('margin-top', '4px').text('matches won')
  team('blue')

  // wide screens get one long line score, phones one small table per match
  for (const group of wide ? [rows] : rows.map((m) => [m])) {
    const table = card.append('table').style('table-layout', 'fixed').style('border-top', '1px solid var(--axis)'), start = (m) => (m === group[0] ? null : '1px solid var(--axis)')
    table.append('colgroup').selectAll('col').data([null, ...group.flatMap(() => [...names, 'Total'])]).join('col').style('width', (d) => (d === null ? '60px' : null))
    const top = table.append('tr'), sub = table.append('tr')
    top.append('th').style('border-bottom', 'none')
    sub.append('th')
    for (const m of group) {
      top.append('th').attr('colspan', names.length + 1).style('text-align', 'center').style('color', 'var(--ink)').style('border-bottom', 'none').style('border-left', start(m)).style('padding-top', '10px').text(`Match ${m.match}`)
      for (const p of [...names, 'Total']) sub.append('th').style('font-size', '11px').style('font-weight', 400).style('text-align', 'center').style('padding', '2px 0 6px').style('border-left', p === names[0] ? start(m) : null).text(p === 'Endgame' && wide ? 'End' : p)
    }
    for (const a of SIDES) {
      const tr = table.append('tr')
      const label = tr.append('td').style('padding', '11px 0 11px 8px').style('font-weight', 600)
      label.append('span').style('display', 'inline-block').style('width', '9px').style('height', '9px').style('border-radius', '2px').style('margin-right', '5px').style('background', alliance(a))
      label.append('span').text(a === 'red' ? 'Red' : 'Blue')
      for (const m of group) {
        for (const p of names) {
          const won = winnerOf(m) === a && decider(m) === p
          tip(tr.append('td').datum(m).style('text-align', 'center').style('padding', '11px 0').style('font-size', '13px').style('font-weight', won ? 700 : 400).style('border-left', p === names[0] ? start(m) : null).style('background', won ? `var(--${a}-soft)` : null).text(m[a].parts[p]),
            () => ({ title: `Match ${m.match}, ${p.toLowerCase()}`, rows: SIDES.map((s) => [s === 'red' ? 'Red' : 'Blue', m[s].parts[p], alliance(s)]) }))
        }
        const won = winnerOf(m) === a
        tr.append('td').style('text-align', 'center').style('padding', '6px 0').append('span').style('display', 'inline-block').style('padding', '3px 5px').style('border-radius', '4px').style('font-size', '14px').style('font-weight', 700)
          .style('background', won ? alliance(a) : null).style('color', won ? 'var(--on-dark)' : null).text(m[a].score)
      }
    }
  }
}

export function takeaway(rows) {
  const decided = rows.filter(winnerOf), last = decided.at(-1), champion = winnerOf(last), part = decider(last)
  const times = decided.filter((m) => decider(m) === part).length, first = winnerOf(decided[0])
  const name = (a) => (a === 'red' ? 'Red' : 'Blue')
  return `${name(champion)} ${first === champion ? 'won the first match and the last' : 'lost the first match and still won the final'}. ${part} made the biggest difference in ${times === decided.length ? 'every match' : `${times} of ${decided.length} matches`}: in the last one it was worth ${gain(last, part)} points more to the winner.`
}
