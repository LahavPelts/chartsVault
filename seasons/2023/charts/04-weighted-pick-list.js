import { d3, frame, slider, memory, bar, tip, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-04',
  title: 'What if we care more about defense?',
  question: 'How does the pick list change when some skills count more than others?',
  form: 'Weighted pick list',
  family: 'ranking',
  data: 'scouting_phoenix5654.csv',
  scope: 'Israel district event 3, 2023, 30 robots, the top 15 of the list are shown',
  shape: '[{ team, matches, skills: { Defense: { value, share }, ... } }] one row per robot; share is value divided by the best robot at that skill',
  read: 'Move a slider to say how much a skill matters to you. Each robot gets 0 to 100 points per skill, and 100 goes to the best robot of the event. The bar is the weighted average, and its blocks show where it comes from. The last column compares the place with an ordinary list where defense counts 1. Defense is the share of matches where scouts said the defending worked.',
  adapt: 'Put your own skills in SKILLS and the weights of your ordinary list in USUAL. START is what a reader sees first.',
}

const EVENT = '2023isde3', SHOW = 15
const WORKED = ['disrupted_opponent', 'defended_and_harassed', 'stopped_opponent_scoring', 'gave_alliance_advantage']
const SKILLS = {
  'Teleop pieces': (r) => r.tele_pieces,
  'Auto pieces': (r) => r.auto_pieces,
  'Auto balance': (r) => +(r.auto_charge === 'engaged'),
  'End balance': (r) => +(r.endgame === 'engaged'),
  'Defense': (r) => +WORKED.includes(r.defense_rating),
}
const USUAL = { 'Teleop pieces': 4, 'Auto pieces': 2, 'Auto balance': 1, 'End balance': 2, 'Defense': 1 }
const START = { ...USUAL, 'Defense': 3 }
const NAMES = Object.keys(SKILLS), color = cat(NAMES)
const report = (r) => `${r.match} ${r.team}`   // some robots were scouted twice in one match, the last report counts

export function prepare({ scouting_phoenix5654 }) {
  const played = uniqueBy(scouting_phoenix5654.filter((r) => r.event === EVENT && r.team_matches_schedule !== 0 && r.role !== 'no_show'), report, 'last')
  const robots = [...groupBy(played, 'team')].map(([team, g]) => ({ team, matches: g.length, skills: Object.fromEntries(NAMES.map((n) => [n, { value: mean(g.map(SKILLS[n])) }])) }))
  for (const n of NAMES) { const best = d3.max(robots, (d) => d.skills[n].value); for (const d of robots) d.skills[n].share = d.skills[n].value / best }
  return robots
}

/** Every robot with its score for these weights, best first, and how far it moved from the usual list. */
function ranked(rows, weights) {
  const order = (w) => {
    const all = d3.sum(Object.values(w)) || 1
    return d3.sort(rows.map((d) => ({ ...d, score: d3.sum(NAMES, (n) => (100 * w[n] * d.skills[n].share) / all) })), (d) => -d.score)
  }
  const usual = new Map(order(USUAL).map((d, i) => [d.team, i + 1])), total = d3.sum(Object.values(weights)) || 1
  return order(weights).map((d, i) => {
    let at = 0
    const blocks = NAMES.map((name) => { const value = (100 * weights[name] * d.skills[name].share) / total, b = { d, name, value, from: at }; at += value; return b })
    const last = blocks.findLast((b) => b.value)
    if (last) last.end = true   // only the end of the whole bar is rounded
    return { ...d, place: i + 1, moved: usual.get(d.team) - i - 1, blocks }
  })
}

export function draw(el, rows) {
  const state = memory(el, START), step = 25
  const f = frame(el, { height: SHOW * step + 30, margin: { top: 26, bottom: 4, left: 74, right: 92 } }), x = d3.scaleLinear([0, 100], [0, f.w])
  for (const n of NAMES) {   // the coloured square makes the sliders the legend too
    const box = d3.select(slider(f, { label: n, min: 0, max: 5, step: 1, value: state[n] }, (v) => { state[n] = v; update(300) }).node().parentNode)
    box.insert('i', 'span').style('width', '11px').style('height', '11px').style('border-radius', '2px').style('background', color(n))
    box.select('span').style('width', '82px')
    box.select('input').style('width', '78px')
  }
  for (const [text, at, anchor] of [['Robot', -48, 'start'], ['Weighted score, 0 to 100', 0, 'start'], ['Places moved', f.w + 88, 'end']])
    f.g.append('text').attr('class', 'soft').attr('x', at).attr('y', -11).attr('text-anchor', anchor).text(text)
  const list = f.g.append('g')

  function update(time) {
    const best = ranked(rows, state).slice(0, SHOW)
    x.domain([0, d3.max(best, (d) => d.score) || 1])
    const line = list.selectAll('g.robot').data(best, (d) => d.team).join((enter) => {
      const g = enter.append('g').attr('class', 'robot').attr('transform', (d) => `translate(0,${(d.place - 1) * step})`)
      for (const [name, at, anchor] of [['place', -56, 'end'], ['strong team', -48, 'start'], ['score', 0, 'start'], ['moved', f.w + 88, 'end']])
        g.append('text').attr('class', name).attr('x', at).attr('y', step / 2 + 4).attr('text-anchor', anchor)
      return g
    })
    line.select('.place').style('fill', C.ink2).text((d) => d.place)
    line.select('.team').text((d) => d.team)
    line.select('.moved').text((d) => (d.moved > 0 ? `▲ ${d.moved}` : d.moved < 0 ? `▼ ${-d.moved}` : '=')).style('font-weight', (d) => (d.moved >= 5 ? 650 : 400))
    const marks = line.selectAll('path').data((d) => d.blocks, (b) => b.name).join('path').attr('fill', (b) => color(b.name))
    tip(marks, (b) => ({ title: `${b.d.team}: ${fmt.int(b.d.score)} points`, rows: NAMES.map((n) => [n, `${fmt.int(100 * b.d.skills[n].share)} x ${state[n]}`, color(n)]) }))
    const move = (s) => (time ? s.transition().duration(time) : s)
    move(line).attr('transform', (d) => `translate(0,${(d.place - 1) * step})`)
    move(marks).attr('d', (b) => bar(x(b.from), 4, Math.max(0, x(b.value) - 2), step - 8, 'right', b.end ? 3 : 0))
    move(line.select('.score').text((d) => fmt.int(d.score))).attr('x', (d) => x(d.score) + 6)
  }
  update(0)
}

export function takeaway(rows) {
  const usual = ranked(rows, USUAL).slice(0, 5).map((d) => d.team), list = ranked(rows, START), stay = list.slice(0, 5).filter((d) => usual.includes(d.team)).length
  const jump = d3.max(list.slice(0, SHOW), (d) => d.moved), best = list.slice(0, SHOW).filter((d) => d.moved === jump).map((d) => d.team)
  const times = (n) => (n === 1 ? 'once' : `${n} times`)
  return `Count defense ${times(START.Defense)} instead of ${times(USUAL.Defense)} and ${best.join(' and ')} climb${best.length === 1 ? 's' : ''} ${jump} places. The top hardly moves: ${stay === 5 ? 'all' : stay} of the usual top 5 stay in the top 5.`
}
