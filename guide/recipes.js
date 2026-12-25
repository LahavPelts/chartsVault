// The data guide. Each recipe is one small function: tables in, a new table out.
// data.html shows this code next to the same recipe in recipes.py and runs it live; the tests check that both give the same answer.
import { groupBy, summarise, join, derive, pick, top, sortBy, rank, uniqueBy, pivotLonger, pivotWider, robotRows, withinGroup, rollingMean, toCsv, matchOrder } from '../lib/data.js'
import { sum, mean, median, min, max, sd, mad, quantile, boxStats, percentRanks, zScores, weightedMean, shrink, rateInterval, correlation, linearFit, multiFit, kde, kmeans, distance, opr, eloChange, winChance, random } from '../lib/stats.js'

// ───────────── 1. Look before you chart ─────────────
export function describeColumns({ scouting }) {
  return Object.keys(scouting[0]).map((column) => {
    const known = scouting.map((r) => r[column]).filter((v) => v !== null)
    const numbers = known.length > 0 && known.every((v) => typeof v === 'number')
    return {
      column, blank: scouting.length - known.length, different: new Set(known).size,
      lowest: numbers ? min(known) : null, middle: numbers ? median(known) : null, highest: numbers ? max(known) : null,
    }
  })
}

export function blankOrZero({ scouting }) {
  const rows = scouting.filter((r) => r.on_schedule === 1 && r.entry === 1)
  return summarise(rows, 'event', {
    reports: (g) => g.length,
    blank: (g) => g.filter((r) => r.cubes_exchange === null).length,
    blanks_skipped: (g) => mean(g.map((r) => r.cubes_exchange)),
    blanks_as_zero: (g) => mean(g.map((r) => r.cubes_exchange ?? 0)),
  })
}

export function matchDays({ matches }) {
  const HOURS = 2 // Israel in March is 2 hours ahead of UTC
  const rows = matches.filter((r) => r.event === '2025iscmp' && r.alliance === 'red').map((r) => {
    const local = new Date((r.time + HOURS * 3600) * 1000).toISOString() // 2025-03-26T10:00:00.000Z
    return { match: r.match, day: local.slice(0, 10), clock: local.slice(11, 16), time: r.time }
  })
  return summarise(sortBy(rows, 'time'), 'day', { matches: (g) => g.length, first: (g) => g[0].clock, last: (g) => g.at(-1).clock })
}

// ───────────── 2. Clean ─────────────
export function repeatReports({ scouting }) {
  const rows = scouting.filter((r) => r.team_matches_schedule === 1)
  const robots = summarise(rows, ['match', 'team'], {
    reports: (g) => g.length,
    newest: (g) => g.at(-1).tele_pieces, // the same as uniqueBy(rows, (r) => `${r.match} ${r.team}`, 'last')
    average: (g) => mean(g.map((r) => r.tele_pieces)),
  })
  return robots.filter((r) => r.reports > 1)
}

export function wrongTeams({ scouting, matches }) {
  const key = (r) => `${r.event} ${r.match} ${r.team}`
  const played = new Set(robotRows(matches).map(key))
  const lineup = new Map(matches.map((r) => [`${r.event} ${r.match} ${r.alliance}`, [r.team1, r.team2, r.team3]]))
  return scouting.filter((r) => !played.has(key(r))).map((r) => ({
    match: r.match, alliance: r.alliance, written: r.team,
    on_the_field: lineup.get(`${r.event} ${r.match} ${r.alliance}`)?.join(', ') ?? 'no such match',
  }))
}

export function wordsToNumbers({ scouting }) {
  const POINTS = { climbed: 3, parked: 1, failed_climb: 0, no_attempt: 0 }
  const rows = derive(scouting, { points: (r) => POINTS[r.endgame], climbed: (r) => (r.endgame === 'climbed' ? 1 : 0) })
  return summarise(rows, 'event', {
    robots: (g) => g.length,
    climb_rate: (g) => mean(g.map((r) => r.climbed)), // the average of 0s and 1s is a rate
    endgame_points: (g) => mean(g.map((r) => r.points)),
  })
}

export function impossibleValues({ cycles }) {
  const SHORTEST = 2, LONGEST = 135 // teleop lasts 135 seconds
  const all = cycles.map((r) => r.cycle_seconds).filter((v) => v !== null)
  const possible = all.filter((v) => v >= SHORTEST && v <= LONGEST)
  return [['every number', all], ['possible ones', possible]]
    .map(([kept, v]) => ({ kept, cycles: v.length, average: mean(v), median: median(v), longest: max(v) }))
}

export function outliers({ scouting }) {
  const v = scouting.map((r) => r.docking_seconds).filter((x) => x !== null)
  const q1 = quantile(v, 0.25), q3 = quantile(v, 0.75), box = 1.5 * (q3 - q1)
  const middle = median(v), spread = mad(v)
  const rows = v.map((seconds) => ({
    seconds,
    box_rule: seconds < q1 - box || seconds > q3 + box,
    median_rule: Math.abs(seconds - middle) > 3.5 * spread,
  }))
  return sortBy(rows.filter((r) => r.box_rule || r.median_rule), 'seconds', 'desc')
}

// ───────────── 3. Reshape ─────────────
export function pickAndSort({ teams }) {
  const event = teams.filter((r) => r.event === '2025iscmp')
  return pick(top(event, 8, 'epa'), ['team', 'name', 'epa', 'auto_epa', 'teleop_epa', 'endgame_epa'])
}

export function pointsFromCounts({ scouting }) {
  const WORTH = {
    auto_low: 3, auto_mid_cones: 4, auto_mid_cubes: 4, auto_high_cones: 6, auto_high_cubes: 6,
    tele_low: 2, tele_mid_cones: 3, tele_mid_cubes: 3, tele_high_cones: 5, tele_high_cubes: 5,
  }
  const points = (r) => Object.entries(WORTH).reduce((total, [column, each]) => total + (r[column] ?? 0) * each, 0)
  return pick(derive(scouting, { points }), ['event', 'match', 'team', 'points'])
}

export function wideToLong({ scouting }) {
  const average = (columns) => (g) => mean(g.map((r) => sum(columns.map((c) => r[c]))))
  const wide = summarise(scouting, 'event', {
    low: average(['tele_low']),
    middle: average(['tele_mid_cones', 'tele_mid_cubes']),
    high: average(['tele_high_cones', 'tele_high_cubes']),
  })
  return pivotLonger(wide, ['low', 'middle', 'high'], { names: 'row', values: 'pieces' })
}

export function longToWide({ cycles }) {
  const placed = cycles.filter((r) => ['high', 'mid', 'low'].includes(r.row))
  const counts = summarise(placed, ['row', 'piece'], { placed: (g) => g.length })
  return sortBy(pivotWider(counts, { id: 'row', names: 'piece', values: 'placed', fill: 0 }), 'cone', 'desc')
}

export function teamByMatch({ scouting }) {
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const numbered = withinGroup(rows, 'team', 'match', 'nth', (values, i) => `match ${i + 1}`)
  const wide = pivotWider(numbered, { id: 'team', names: 'nth', values: 'tele_speaker_made' })
  const averages = summarise(rows, 'team', { average: (g) => mean(g.map((r) => r.tele_speaker_made)) })
  return top(sortBy(join(wide, averages, 'team'), 'team'), 8, 'average')
}

export function robotsFromAlliances({ matches }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const teams = summarise(robotRows(quals), 'team', { // one row per robot instead of one per alliance
    matches: (g) => g.length,
    wins: (g) => g.filter((r) => r.result === 'W').length,
    alliance_score: (g) => mean(g.map((r) => r.score)),
  })
  return top(teams, 8, 'alliance_score')
}

// ───────────── 4. Combine ─────────────
export function addTeamInfo({ scouting, teams }) {
  const averages = summarise(scouting, ['event', 'team'], { speaker: (g) => mean(g.map((r) => r.tele_speaker_made)) })
  const both = join(averages, teams, ['event', 'team'], 'inner') // both columns must match: a team can play many events
  return pick(top(sortBy(both.filter((r) => r.event === '2024new'), 'team'), 8, 'speaker'), ['team', 'name', 'country', 'speaker', 'opr'])
}

export function scoutedVersusOfficial({ scouting, official }) {
  const made = (r) => r.auto_speaker_made + r.auto_amp_made + r.tele_speaker_made + r.tele_amp_made
  const sums = summarise(scouting, ['event', 'match', 'alliance'], { robots: (g) => g.length, scouted: (g) => sum(g.map(made)) })
  const both = join(official, sums.filter((r) => r.robots === 3), ['event', 'match', 'alliance'], 'inner')
  return both.map((r) => {
    const real = r.auto_speaker_notes + r.auto_amp_notes + r.tele_speaker_notes_plain + r.tele_speaker_notes_amplified + r.tele_amp_notes
    return { event: r.event, match: r.match, alliance: r.alliance, scouted: r.scouted, official: real, error: r.scouted - real }
  })
}

export function partners({ matches }) {
  const rows = matches.filter((r) => r.event === '2025isde1' && r.level === 'qm')
  const pairs = rows.flatMap((r) => {
    const [a, b, c] = [r.team1, r.team2, r.team3].sort((x, y) => x - y)
    return [[a, b], [a, c], [b, c]].map(([team, partner]) => ({ team, partner, score: r.score }))
  })
  const together = summarise(pairs, ['team', 'partner'], { matches: (g) => g.length, average_score: (g) => mean(g.map((r) => r.score)) })
  return top(sortBy(sortBy(together.filter((r) => r.matches > 1), 'partner'), 'team'), 10, 'average_score')
}

export function stackSeasons({ y2022, y2023, y2025, y2026 }) {
  const all = Object.entries({ 2022: y2022, 2023: y2023, 2025: y2025, 2026: y2026 })
    .flatMap(([year, rows]) => rows.map((r) => ({ year: +year, team: r.team, rating: r.norm_epa })))
  const teams = summarise(all, 'team', { years: (g) => g.length, average: (g) => mean(g.map((r) => r.rating)) })
  const best = new Set(top(teams.filter((t) => t.years === 4), 5, 'average').map((t) => t.team))
  return sortBy(sortBy(all.filter((r) => best.has(r.team)), 'year'), 'team')
}

// ───────────── 5. Summarise each robot ─────────────
export function perRobot({ scouting }) {
  const rows = scouting.filter((r) => r.event === '2024new')
  const robots = summarise(rows, 'team', {
    matches: (g) => g.length,
    average: (g) => mean(g.map((r) => r.tele_speaker_made)),
    best: (g) => max(g.map((r) => r.tele_speaker_made)),
  })
  return top(sortBy(robots, 'team'), 8, 'average') // equal averages: lowest team number first
}

export function floorAndCeiling({ scouting }) {
  const rows = scouting.filter((r) => r.event === '2024new')
  const robots = summarise(rows, 'team', {
    floor: (g) => quantile(g.map((r) => r.tele_speaker_made), 0.1),
    middle: (g) => median(g.map((r) => r.tele_speaker_made)),
    ceiling: (g) => quantile(g.map((r) => r.tele_speaker_made), 0.9),
    spread: (g) => sd(g.map((r) => r.tele_speaker_made)),
  })
  return top(sortBy(robots, 'team'), 8, 'floor')
}

export function successRate({ scouting }) {
  const tried = scouting.filter((r) => r.event === '2024new' && ['climbed', 'failed_climb'].includes(r.endgame))
  const robots = summarise(tried, 'team', { tries: (g) => g.length, climbs: (g) => g.filter((r) => r.endgame === 'climbed').length })
  const withRange = derive(robots, {
    rate: (r) => r.climbs / r.tries,
    at_least: (r) => rateInterval(r.climbs, r.tries).low, // 95% sure the real rate is above this
  })
  return top(sortBy(withRange, 'team'), 10, 'at_least')
}

export function recentCountsMore({ scouting }) {
  const HALF_LIFE = 3 // a match played 3 matches ago counts half
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const robots = [...groupBy(rows, 'team')].map(([team, g]) => {
    const notes = g.map((r) => r.tele_speaker_made)
    const weights = notes.map((_, i) => 0.5 ** ((notes.length - 1 - i) / HALF_LIFE))
    return { team, average: mean(notes), recent: weightedMean(notes, weights), change: weightedMean(notes, weights) - mean(notes) }
  })
  return top(robots, 8, 'change')
}

export function rollingAndTrend({ scouting }) {
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const rolling = withinGroup(rows, 'team', 'tele_speaker_made', 'last_three', rollingMean(3))
  const robots = summarise(rolling, 'team', {
    first_three: (g) => g[2].last_three,
    last_three: (g) => g.at(-1).last_three,
    notes_more_per_match: (g) => linearFit(g.map((_, i) => i), g.map((r) => r.tele_speaker_made)).slope,
  })
  return top(robots, 8, 'notes_more_per_match')
}

export function shareOfAlliance({ scouting }) {
  const rows = derive(scouting.filter((r) => r.event === '2024new'), { notes: (r) => r.tele_speaker_made + r.tele_amp_made })
  const shares = withinGroup(rows, (r) => `${r.match} ${r.alliance}`, 'notes', 'share', (values, i) => (sum(values) ? values[i] / sum(values) : null))
  const robots = summarise(shares, 'team', { notes: (g) => mean(g.map((r) => r.notes)), share: (g) => mean(g.map((r) => r.share)) })
  return top(robots, 8, 'share')
}

// ───────────── 6. Compare fairly ─────────────
const skills = (scouting) => sortBy(summarise(scouting.filter((r) => r.event === '2024new'), 'team', {
  speaker: (g) => mean(g.map((r) => r.tele_speaker_made)),
  amp: (g) => mean(g.map((r) => r.tele_amp_made)),
  passes: (g) => mean(g.map((r) => r.passes)),
  climbs: (g) => mean(g.map((r) => (r.endgame === 'climbed' ? 1 : 0))),
}), 'team')

export function percentiles({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  const scaled = Object.fromEntries(columns.map((c) => [c, percentRanks(robots.map((r) => r[c]))])) // 0 = lowest at the event, 1 = highest
  return robots.map((r, i) => ({ team: r.team, ...Object.fromEntries(columns.map((c) => [c, scaled[c][i]])) }))
}

export function standardScores({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  const scaled = Object.fromEntries(columns.map((c) => [c, zScores(robots.map((r) => r[c]))])) // 0 = average, +1 = one typical step above
  return robots.map((r, i) => ({ team: r.team, ...Object.fromEntries(columns.map((c) => [c, scaled[c][i]])) }))
}

export function pickList({ scouting }) {
  const WEIGHTS = { speaker: 0.45, passes: 0.2, climbs: 0.25, amp: 0.1 } // what your alliance needs; they add up to 1
  const robots = percentiles({ scouting })
  const scored = derive(robots, { score: (r) => sum(Object.entries(WEIGHTS).map(([skill, weight]) => weight * r[skill])) })
  return pick(rank(scored, 'score', { name: 'place' }).slice(0, 10), ['place', 'team', 'score', 'speaker', 'amp', 'passes', 'climbs'])
}

export function rankingTable({ matches }) {
  const WIN = 3, TIE = 1 // since 2025; a win was worth 2 before
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const earned = derive(robotRows(quals), { rp: (r) => (r.result === 'W' ? WIN : r.result === 'T' ? TIE : 0) + r.rp1 + r.rp2 + r.rp3 })
  const teams = summarise(earned, 'team', { matches: (g) => g.length, points: (g) => sum(g.map((r) => r.rp)), average: (g) => mean(g.map((r) => r.rp)) })
  return pick(rank(sortBy(teams, 'team'), 'average'), ['rank', 'team', 'matches', 'points', 'average']) // equal teams share a rank
}

export function fewMatches({ scouting }) {
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const robots = [...groupBy(rows, 'team').values()].map((g) => {
    const notes = g.map((r) => r.tele_speaker_made)
    return { early: mean(notes.slice(0, 3)), later: mean(notes.slice(3)) }
  })
  const everyone = mean(robots.map((r) => r.early))
  const guesses = {
    'its first 3 matches': (r) => r.early,
    'the event average': () => everyone,
    'pulled toward the average': (r) => shrink(r.early, 3, everyone, 2), // the average counts as 2 extra matches
  }
  return Object.entries(guesses).map(([guess, f]) => ({ guess, typical_miss: mean(robots.map((r) => Math.abs(f(r) - r.later))) }))
}

export function acrossEvents({ scouting }) {
  const averages = summarise(scouting, ['event', 'team'], { speaker: (g) => mean(g.map((r) => r.tele_speaker_made)) })
  const scaled = withinGroup(averages, 'event', 'speaker', 'above_event', (values, i) => (values[i] - mean(values)) / sd(values))
  const twice = [...groupBy(scaled, 'team').values()].filter((g) => g.length > 1).flat()
  return sortBy(sortBy(twice, 'event'), 'team')
}

// ───────────── 7. Get shapes ready to draw ─────────────
export function bins({ matches }) {
  const WIDTH = 25
  const scores = matches.flatMap((r) => [r.red, r.blue])
  const rows = summarise(scores.map((s) => ({ from: Math.floor(s / WIDTH) * WIDTH })), 'from', { alliances: (g) => g.length })
  return sortBy(derive(rows, { to: (r) => r.from + WIDTH, share: (r) => r.alliances / scores.length }), 'from')
}

export function density({ matches }) {
  const scores = matches.filter((r) => r.event === '2025iscmp').map((r) => r.score)
  const curve = kde(scores) // curve(x) is the height of the smooth line at x
  return Array.from({ length: 14 }, (_, i) => ({ score: i * 25, height: curve(i * 25) }))
}

export function boxNumbers({ matches }) {
  return [...groupBy(matches, 'week')].map(([week, g]) => {
    const b = boxStats(g.flatMap((r) => [r.red, r.blue]))
    return { week, low: b.low, q1: b.q1, median: b.median, q3: b.q3, high: b.high, outliers: b.outliers.length }
  })
}

export function oneSideOfTheField({ scouting }) {
  const FIELD = 16.54 // metres, from season.json
  const rows = uniqueBy(scouting.filter((r) => r.start_x_m !== null), (r) => `${r.match} ${r.team}`, 'last')
    .map((r) => ({ x: r.alliance === 'red' ? FIELD - r.start_x_m : r.start_x_m, y: r.start_y_m, auto: r.auto_pieces })) // mirror red onto blue
  const spots = derive(rows, { x: (r) => Math.floor(r.x), y: (r) => Math.floor(r.y) }) // squares of one metre
  const counts = summarise(spots, ['x', 'y'], { robots: (g) => g.length, auto_pieces: (g) => mean(g.map((r) => r.auto)) })
  return top(sortBy(sortBy(counts, 'y'), 'x'), 8, 'robots')
}

// ───────────── 8. Rate robots ─────────────
export function oprRating({ matches }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const alliances = quals.map((r) => ({ teams: [r.team1, r.team2, r.team3], score: r.score }))
  const ratings = opr(alliances) // which rating per robot explains all the scores best?
  return top([...ratings].map(([team, points]) => ({ team, opr: points })), 8, 'opr')
}

export function splitAnyColumn({ matches }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const alliances = quals.map((r) => ({ teams: [r.team1, r.team2, r.team3], l4: r.coral_l4, net: r.net_algae, against: r.opp_score }))
  const l4 = opr(alliances, 'l4'), net = opr(alliances, 'net'), dpr = opr(alliances, 'against')
  return top([...l4].map(([team, value]) => ({ team, level_4_coral: value, net_algae: net.get(team), opponents_score: dpr.get(team) })), 8, 'level_4_coral')
}

export function eloRating({ matches }) {
  const rows = sortBy(matches.filter((r) => r.event === '2025iscmp' && r.alliance === 'red'), 'time')
  const blue = new Map(matches.filter((r) => r.event === '2025iscmp' && r.alliance === 'blue').map((r) => [r.match, r]))
  const rating = new Map(), of = (team) => rating.get(team) ?? 1500
  for (const red of rows) {
    const A = [red.team1, red.team2, red.team3], b = blue.get(red.match), B = [b.team1, b.team2, b.team3]
    const change = eloChange(mean(A.map(of)), mean(B.map(of)), { W: 1, T: 0.5, L: 0 }[red.result])
    A.forEach((t) => rating.set(t, of(t) + change))
    B.forEach((t) => rating.set(t, of(t) - change))
  }
  return top([...rating].map(([team, elo]) => ({ team, elo })), 8, 'elo')
}

export function scheduleLuck({ matches, teams }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const epa = new Map(teams.filter((r) => r.event === '2025iscmp').map((r) => [r.team, r.epa]))
  const lineup = new Map(quals.map((r) => [`${r.match} ${r.alliance}`, [r.team1, r.team2, r.team3]]))
  const average = (list) => mean(list.map((t) => epa.get(t)))
  const rows = robotRows(quals).map((r) => ({
    team: r.team,
    partners: average(lineup.get(`${r.match} ${r.alliance}`).filter((t) => t !== r.team)),
    opponents: average(lineup.get(`${r.match} ${r.alliance === 'red' ? 'blue' : 'red'}`)),
  }))
  const teamsLuck = summarise(rows, 'team', { partners: (g) => mean(g.map((r) => r.partners)), opponents: (g) => mean(g.map((r) => r.opponents)) })
  return top(derive(teamsLuck, { luck: (r) => r.partners - r.opponents }), 8, 'luck') // above zero: friends stronger than rivals
}

// ───────────── 9. Predict ─────────────
export function winChances({ matches, teams }) {
  const event = matches.filter((r) => r.event === '2025iscmp'), epa = new Map(teams.filter((r) => r.event === '2025iscmp').map((r) => [r.team, r.epa]))
  const expected = (r) => sum([r.team1, r.team2, r.team3].map((t) => epa.get(t)))
  const miss = sd(event.filter((r) => r.level === 'qm').map((r) => r.score - expected(r))) // how far scores usually are from the sum
  const blue = new Map(event.filter((r) => r.alliance === 'blue').map((r) => [r.match, r]))
  return event.filter((r) => r.alliance === 'red' && r.level !== 'qm').map((r) => {
    const b = blue.get(r.match)
    return { match: r.match, red: expected(r), blue: expected(b), red_chance: winChance(expected(r), miss, expected(b), miss), winner: r.score > b.score ? 'red' : r.score < b.score ? 'blue' : 'tie' }
  })
}

export function simulateRanking({ matches }) {
  const TIMES = 2000, KNOWN = 50, SEATS = 8 // pretend only the first 50 qualification matches were played
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const teamsOf = (r) => [r.team1, r.team2, r.team3], wins = new Map(quals.flatMap(teamsOf).map((t) => [t, 0]))
  for (const r of quals) if (r.num <= KNOWN && r.result === 'W') teamsOf(r).forEach((t) => wins.set(t, wins.get(t) + 1))
  const left = quals.filter((r) => r.num > KNOWN && r.alliance === 'red')
  const other = new Map(quals.filter((r) => r.alliance === 'blue').map((r) => [r.num, r]))
  const inTop = new Map([...wins.keys()].map((t) => [t, 0])), rng = random(1)
  for (let i = 0; i < TIMES; i++) {
    const total = new Map(wins)
    for (const r of left) teamsOf(rng() < r.win_prob ? r : other.get(r.num)).forEach((t) => total.set(t, total.get(t) + 1))
    const order = [...total].map(([team, w]) => ({ team, w: w + rng() * 0.5 })).sort((a, b) => b.w - a.w) // equal wins: a coin decides
    order.slice(0, SEATS).forEach((d) => inTop.set(d.team, inTop.get(d.team) + 1))
  }
  const rows = [...inTop].map(([team, n]) => ({ team, wins_so_far: wins.get(team), chance_of_top_8: n / TIMES }))
  return top(sortBy(rows, 'team'), 12, 'chance_of_top_8')
}

export function honestForecast({ matches }) {
  const played = matches.filter((r) => r.red !== r.blue).map((r) => ({ said: r.red_win_prob, won: r.red > r.blue ? 1 : 0 }))
  const rows = derive(played, { group: (r) => Math.min(9, Math.floor(r.said * 10)) })
  return sortBy(summarise(rows, 'group', {
    matches: (g) => g.length,
    said: (g) => mean(g.map((r) => r.said)),
    happened: (g) => mean(g.map((r) => r.won)), // an honest forecast has said = happened
  }), 'group')
}

// ───────────── 10. Find patterns ─────────────
export function correlations({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  return columns.map((a) => ({ skill: a, ...Object.fromEntries(columns.map((b) => [b, correlation(robots.map((r) => r[a]), robots.map((r) => r[b]))])) }))
}

export function whatIsItWorth({ scouting, official }) {
  const count = (f) => (g) => sum(g.map(f))
  const sums = summarise(scouting, ['event', 'match', 'alliance'], {
    robots: (g) => g.length,
    speaker: count((r) => r.tele_speaker_made), amp: count((r) => r.tele_amp_made), climb: count((r) => (r.endgame === 'climbed' ? 1 : 0)),
  })
  const rows = join(official, sums.filter((r) => r.robots === 3), ['event', 'match', 'alliance'], 'inner')
  const fit = multiFit(rows.map((r) => [r.speaker, r.amp, r.climb]), rows.map((r) => r.teleop_points)) // official points from scouted counts
  return ['nothing at all', 'one speaker note', 'one amp note', 'one climb'].map((what, i) => ({ what, points: fit.coef[i] }))
}

export function robotTypes({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  const scaled = columns.map((c) => zScores(robots.map((r) => r[c]))) // same scale first, or the biggest number decides alone
  const { labels } = kmeans(robots.map((_, i) => scaled.map((v) => v[i])), 3)
  const groups = summarise(derive(robots, { type: (r, i) => labels[i] }), 'type', {
    robots: (g) => g.length, ...Object.fromEntries(columns.map((c) => [c, (g) => mean(g.map((r) => r[c]))])),
  })
  return sortBy(groups, 'speaker', 'desc').map(({ type, ...rest }) => rest)
}

export function similarRobots({ scouting }) {
  const TEAM = 254
  const robots = standardScores({ scouting }), vector = (r) => [r.speaker, r.amp, r.passes, r.climbs]
  const target = vector(robots.find((r) => r.team === TEAM))
  const rows = robots.filter((r) => r.team !== TEAM).map((r) => ({ team: r.team, difference: distance(vector(r), target) }))
  return sortBy(rows, 'difference').slice(0, 6) // the closest robots play most alike
}

// ───────────── 11. Check the scouts ─────────────
export function scoutError({ scouting, official }) {
  const errors = new Map(scoutedVersusOfficial({ scouting, official }).map((r) => [`${r.event} ${r.match} ${r.alliance}`, r.error]))
  const rows = scouting.map((r) => ({ scout: r.scouter, error: errors.get(`${r.event} ${r.match} ${r.alliance}`) })).filter((r) => r.error !== undefined)
  const scouts = summarise(rows, 'scout', {
    forms: (g) => g.length,
    average_error: (g) => mean(g.map((r) => r.error)), // shared with two other scouts, so it only means something over many matches
    typical_size: (g) => mean(g.map((r) => Math.abs(r.error))),
  })
  return sortBy(sortBy(scouts.filter((r) => r.forms >= 15), 'scout'), 'typical_size')
}

export function twoScouts({ scouting }) {
  const pairs = [...groupBy(scouting.filter((r) => r.on_schedule === 1), (r) => `${r.event} ${r.match} ${r.team}`).values()].filter((g) => g.length === 2)
  const same = mean(pairs.map(([a, b]) => (a.climbed === b.climbed ? 1 : 0)))
  const yes = mean(pairs.flat().map((r) => r.climbed)), luck = yes ** 2 + (1 - yes) ** 2 // how often two guessers would agree
  return [
    { check: 'robots watched twice', result: pairs.length },
    { check: 'same answer about the climb', result: same },
    { check: 'the same after removing luck (kappa)', result: (same - luck) / (1 - luck) },
    { check: 'speaker notes apart, on average', result: mean(pairs.map(([a, b]) => Math.abs(a.tele_speaker - b.tele_speaker))) },
  ]
}

// ───────────── 12. Bring in and send out ─────────────
export function fromTheBlueAlliance({ download }) {
  const number = (key) => +key.replace('frc', '')
  return download.flatMap((m) => ['red', 'blue'].map((alliance) => {
    const mine = m.alliances[alliance], other = m.alliances[alliance === 'red' ? 'blue' : 'red'], parts = m.score_breakdown?.[alliance] ?? {}
    const [team1, team2, team3] = mine.team_keys.map(number)
    return {
      event: m.event_key, match: m.key.split('_')[1], level: m.comp_level, set: m.set_number, num: m.match_number, time: m.actual_time ?? m.time, alliance,
      team1, team2, team3, score: mine.score, opp_score: other.score, result: mine.score > other.score ? 'W' : mine.score < other.score ? 'L' : 'T',
      auto: parts.autoPoints ?? null, foul: parts.foulPoints ?? null,
    }
  })).sort((a, b) => matchOrder(a.match) - matchOrder(b.match))
}

export function saveAsCsv({ scouting }) {
  const rows = pick(scouting.slice(0, 4), ['event', 'match', 'team', 'tele_speaker_made', 'auto_note_preload', 'auto_note_wa'])
  return toCsv(rows) // text: put it in a file, or in new Blob([text]) to offer a download
}
