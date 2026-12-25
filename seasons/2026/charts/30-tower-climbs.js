import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2026-30',
  title: 'How high did robots climb?',
  question: 'How many robots left the floor in the end game, and did it change from March to the district championship?',
  form: 'Tower climb diagram',
  family: 'field',
  data: ['scouting_997.csv', 'matches.csv', 'events.csv'],
  scope: 'Oregon State Fair event in March and Pacific Northwest championship in April 2026, scouted by the same team; the Championship number is official, from qualification matches',
  shape: '[{ event, name, robots, climbed, levels: [{ level, points, count }], floor, champs: { alliances, climbed } }] one row per event',
  read: 'The tower is a frame with three rungs, drawn from the front with the rungs at their true heights. Every small block is one robot in one match, placed at the level it reached when the match ended. Level 1 means off the floor, level 2 above the low rung, level 3 above the middle rung. The grey crowd below stayed on the floor. A robot appears once for every match it played. Counted by scouts; robots that did not come to the match are left out.',
  adapt: 'Change EVENTS. For another climb, put the points and the height of each level in LEVELS and the rungs in TOWER.',
}

const EVENTS = { '2026orsal': 'March event', '2026pncmp': 'District championship' }
const LEVELS = [   // floor = height in metres a robot stands at in the drawing
  { level: 'L3', name: 'Level 3', points: 30, floor: 1.17 }, { level: 'L2', name: 'Level 2', points: 20, floor: 0.71 }, { level: 'L1', name: 'Level 1', points: 10, floor: 0.12 },
]
const TOWER = { rungs: [0.686, 1.143, 1.6], height: 1.831, between: 0.819, post: 0.038, over: 0.149 }   // metres, from the game manual

export function prepare({ scouting_997, matches, events }) {
  const divisions = new Set(events.filter((e) => e.type === 'champs_div').map((e) => e.event)), official = matches.filter((m) => divisions.has(m.event) && m.level === 'qm' && m.endgame_tower !== null)
  const champs = { alliances: official.length, climbed: official.filter((m) => m.endgame_tower > 0).length }
  return Object.entries(EVENTS).map(([event, name]) => {
    // some robots were scouted twice; keep the sheet that saw a climb
    const seen = d3.sort(scouting_997.filter((r) => r.event === event && r.team_matches_schedule && !r.no_show), (r) => +(r.endgame_climb === 'none'))
    const robots = uniqueBy(seen, (r) => `${r.match} ${r.team}`), levels = LEVELS.map(({ level, name: label, points }) => ({ level, name: label, points, count: robots.filter((r) => r.endgame_climb === level).length }))
    const climbed = d3.sum(levels, (l) => l.count)
    return { event, name, robots: robots.length, climbed, levels, floor: robots.length - climbed, champs }
  })
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, small = W < 520, gap = small ? 88 : 104, w = (W - 8 - gap) / 2, cell = small ? 6 : 9.5, high = small ? 168 : 290
  const across = Math.floor(w / cell), lines = Math.ceil(d3.max(rows, (d) => d.floor) / across)
  const f = frame(el, { height: 28 + high + lines * cell + 34, margin: { top: 28, right: 4, bottom: 6, left: 4 } }), k = (high - 8) / TOWER.height, y = (m) => high - m * k
  const big = small ? 9 : 13
  legend(f, [{ label: 'one robot in one match, on the tower', color: C.s2 }, { label: 'stayed on the floor', color: C.muted }])

  const side = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${i * (w + gap)},0)`)
  side.append('text').attr('class', 'strong').attr('x', w / 2).attr('y', -12).attr('text-anchor', 'middle').style('font-size', small ? '12px' : '14px').text((d) => d.name)
  tower(side, w / 2, k, y, high)
  side.append('line').attr('x2', w).attr('y1', high).attr('y2', high).attr('stroke', C.axis).attr('stroke-width', 1.5)

  const crowd = side.append('path').attr('fill', C.muted).attr('d', (d) => d3.range(d.floor).map((i) => `M${(i % across) * cell},${high + 6 + Math.floor(i / across) * cell}h${cell - 1.5}v${cell - 1.5}h${1.5 - cell}z`).join(''))
  const blocks = side.append('g').selectAll('rect').data((d) => d.levels.flatMap((l, j) => d3.range(l.count).map((i) => {
    const row = Math.floor(i / 5), n = Math.min(5, l.count - row * 5)
    return { ...l, event: d, x: w / 2 + ((i % 5) - (n - 1) / 2) * (big + 2) - big / 2, y: y(LEVELS[j].floor) - (row + 1) * (big + 2) }
  }))).join('rect').attr('x', (d) => d.x).attr('y', (d) => d.y).attr('width', big).attr('height', big).attr('rx', 2).attr('fill', C.s2)
  const count = side.append('g').selectAll('text').data((d, i) => d.levels.map((l) => ({ ...l, i }))).join('text').attr('class', 'strong').style('font-size', small ? '13px' : '18px')
  count.attr('x', (d) => w / 2 + (d.i ? 1 : -1) * ((TOWER.between / 2 + TOWER.over) * k + (small ? 7 : 16))).attr('text-anchor', (d) => (d.i ? 'start' : 'end')).attr('y', (d, j) => y(LEVELS[j].floor) - 6).text((d) => d.count)
  side.append('text').attr('x', w / 2).attr('y', high + 6 + lines * cell + 16).attr('text-anchor', 'middle').text((d) => `${d.floor} of ${d.robots}${small ? ' on the floor' : ' stayed on the floor'}`)

  const middle = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(LEVELS).join('g').attr('transform', (l) => `translate(${w + gap / 2},${y(l.floor)})`)
  middle.append('text').attr('class', 'strong').attr('y', -17).text((l) => l.name)
  middle.append('text').attr('class', 'soft').attr('y', -3).text((l) => `${l.points} points`)
  tip(blocks, (d) => ({ title: `${d.name}: ${d.points} points`, rows: [['Robots', `${d.count} of ${d.event.robots}`], ['Share', fmt.pct1(d.count / d.event.robots)]] }))
  tip(crowd, (d) => ({ title: 'Stayed on the floor', rows: [['Robots', `${d.floor} of ${d.robots}`], ['Share', fmt.pct1(d.floor / d.robots)]] }))
}
/** Front view: two posts and three rungs that stick out a little on both sides. */
function tower(g, cx, k, y, floor) {
  const t = g.append('g').style('pointer-events', 'none'), { between, post, over, height } = TOWER, half = (between / 2) * k
  for (const x of [cx - half - post * k, cx + half]) t.append('rect').attr('x', x).attr('y', y(height)).attr('width', Math.max(3, post * k)).attr('height', floor - y(height)).attr('fill', C.muted)
  for (const m of TOWER.rungs) t.append('line').attr('x1', cx - half - over * k).attr('x2', cx + half + over * k).attr('y1', y(m)).attr('y2', y(m)).attr('stroke', C.ink2).attr('stroke-width', 4).attr('stroke-linecap', 'round')
}

export function takeaway(rows) {
  const [early, late] = rows, share = (d) => d.climbed / d.robots, { champs } = late
  return `At the March event a robot climbed in ${early.climbed} of ${early.robots} chances (${fmt.pct1(share(early))}), one per robot and match. At the district championship it was ${late.climbed} of ${late.robots} (${fmt.pct1(share(late))}). At the Championship, ${fmt.pct1(champs.climbed / champs.alliances)} of alliances (three robots) had a climb.`
}
