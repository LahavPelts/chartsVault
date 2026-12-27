// 2018 Power Up: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const yes = (v) => v === 1
const AUTO = ['auto_switch1_s_left', 'auto_switch2_s_left', 'auto_scale1_s_left', 'auto_scale2_s_left']
const PLACES = ['cubes_own_switch', 'cubes_opp_switch', 'cubes_exchange', 'cubes_scale']
const mean = (list) => { const v = list.filter((x) => x !== null); return v.length > 2 ? v.reduce((a, b) => a + b, 0) / v.length : null }
const round = (v) => (v === null ? null : Math.round(v * 10) / 10)
const flag = (v, from) => (v === null ? null : v >= from ? 1 : 0)
// the same facts from match averages, wherever they come from
const facts = ({ auto, scale, vault, own, opp, climbs }) => {
  const switches = own + (opp ?? 0), most = Math.max(scale, vault, switches)
  return { mainPlace: most < 0.5 ? 'hardly any cubes' : most === scale ? 'scale' : most === vault ? 'vault' : 'switches', autoCube: flag(auto, 0.5), scaleCubes: round(scale), vaultCubes: round(vault), switchCubes: round(switches), oppSwitch: flag(opp, 0.5), climbs: flag(climbs, 50), climbRate: climbs === null ? null : Math.round(climbs) }
}

export default {
  year: 2018,
  unit: 'cubes',
  scouting: [
    { id: 'spartronics', by: 'FRC 4915 Spartronics', file: 'scouting_spartronics4915.csv', sheet: (r) => {
      // scouts skipped a box when the number was zero, so an empty box is 0 unless the whole form is empty
      const empty = [...PLACES, ...AUTO, 'auto_crossed_line', 'endgame'].every((k) => r[k] === null), count = (v) => (empty ? null : v ?? 0)
      const autoCubes = empty ? null : AUTO.filter((k) => r[k] > 0).length, [own, opp, vault, scale] = PLACES.map((k) => count(r[k]))
      // one form has a match number that does not exist: keep the number, so that the page can point at it
      return {
        event: r.event, match: r.match ?? `qm${r.match_number}`, team: r.team, alliance: r.alliance, scout: r.scout,
        auto: autoCubes, teleop: empty ? null : own + opp + vault + scale, endgame: empty ? null : 0, // the form counts all cubes after auto together
        n: { autoCubes, vault, scale, ownSwitch: own, oppSwitch: opp, line: r.auto_crossed_line }, end: r.endgame,
        trouble: [r.disabled, r.robot_failure, r.tipped].every((v) => v === null) ? null : [yes(r.disabled) && 'disabled', yes(r.robot_failure) && 'something broke', yes(r.tipped) && 'tipped over'].filter(Boolean),
        // it counts as defending from about a third of the match
        defense: r.endgame === 'defense' ? true : r.defense_pct === null ? null : r.defense_pct >= 30,
      }
    } },
  ],
  notes: [
    'At Mount Vernon scouts left a box empty when the number was zero, so an empty cube box counts as 0. A form with nothing on it is left out.',
    'All robot numbers of 2018 are cubes, not points. An alliance was paid for every second it owned a switch or the scale, so nobody can say how many points one cube was worth.',
    'Climbs are not in the cube total. You find them under robot design. Cubes from the last 30 seconds are counted as teleop, so the endgame number is always 0.',
    'Endgame points are not compared with the official results, because the Levitate power-up gave an alliance a free climb that is not on the form.',
    'Some facts about robots come from averages that several teams collected at 8 events. Each robot is shown there at its best event, so it looks a little better than usual.',
  ],
  // step: robots often changed their job from match to match, so five vault cubes after a match with none is normal
  fields: [
    { key: 'vault', label: 'Vault cubes', most: 12, step: 1.5, main: true },
    { key: 'scale', label: 'Scale cubes', most: 12 },
    { key: 'ownSwitch', label: 'Own switch cubes', most: 10 },
    { key: 'oppSwitch', label: 'Opponent switch cubes', most: 10, step: 1.5 },
    { key: 'autoCubes', label: 'Auto cubes', most: 3 },
  ],
  checks: [
    { key: 'vault', label: 'Vault cubes', official: (m) => (m.vault_points === null ? null : m.vault_points / 5) },
    { key: 'line', label: 'Robots that crossed the auto line', official: (m) => (m.auto_run_points === null ? null : m.auto_run_points / 5) },
  ],
  parts: [
    { key: 'auto_run_points_epa', label: 'Crossing the auto line', unit: 'points' }, { key: 'auto_switch_secs_epa', label: 'Own switch in auto', unit: 'seconds' }, { key: 'auto_scale_secs_epa', label: 'Scale in auto', unit: 'seconds' },
    { key: 'teleop_switch_secs_epa', label: 'Own switch in teleop', unit: 'seconds' }, { key: 'teleop_scale_secs_epa', label: 'Scale in teleop', unit: 'seconds' }, { key: 'vault_points_epa', label: 'Vault', unit: 'points' }, { key: 'endgame_epa', label: 'Climbing and parking', unit: 'points' },
  ],
  pits: [
    { by: 'Pacific Northwest teams, match averages', file: 'pit_pnw_crossteam.csv', robot: (r) => {
      const f = facts({ auto: r.avg_auto_switch + r.avg_auto_scale, scale: r.avg_tele_scale, vault: r.avg_tele_exchange, own: r.avg_tele_switch, opp: r.opp_switch_reported === 1 ? r.avg_tele_opp_switch : null, climbs: r.climb_pct })
      return { ...f, liftsPartner: r.climb_assist === 'yes' ? 1 : null }
    } },
  ],
  observed: (g) => {
    const avg = (k) => mean(g.map((r) => r.n[k])), share = (f) => mean(g.map(f)), ends = g.map((r) => r.end).filter(Boolean)
    const defends = share((r) => (r.defense === null ? null : r.defense ? 1 : 0))
    const climbs = mean(ends.map((e) => (e.startsWith('climb_') ? 100 : 0)))
    return { ...(avg('scale') === null ? {} : facts({ auto: avg('autoCubes'), scale: avg('scale'), vault: avg('vault'), own: avg('ownSwitch'), opp: avg('oppSwitch'), climbs })),
      line: flag(share((r) => r.n.line), 0.8), defends: flag(defends, 1 / 3), liftsPartner: ends.length < 3 ? null : ends.some((e) => /^climb_plus|^no_climb_but/.test(e)) ? 1 : 0 }
  },
  design: [
    { key: 'mainPlace', label: 'Where most of its teleop cubes went', group: 'Scoring', type: 'choice' },
    { key: 'scaleCubes', label: 'Scale cubes per match', unit: 'cubes', group: 'Scoring', type: 'number' }, { key: 'vaultCubes', label: 'Vault cubes per match', unit: 'cubes', group: 'Scoring', type: 'number' }, { key: 'switchCubes', label: 'Cubes on both switches per match', unit: 'cubes', group: 'Scoring', type: 'number' },
    { key: 'autoCube', label: 'At least 1 auto cube in 2 matches, on average', group: 'Scoring', type: 'yes' }, { key: 'line', label: 'Crosses the auto line in 8 of 10 matches or more', group: 'Scoring', type: 'yes' },
    { key: 'oppSwitch', label: 'At least 1 opponent switch cube in 2 matches, on average', group: 'Scoring', type: 'yes' }, { key: 'defends', label: 'Seen defending in a third of its matches or more', group: 'Drive', type: 'yes' },
    { key: 'climbs', label: 'Climbs in half of its matches or more', group: 'Climb', type: 'yes' }, { key: 'climbRate', label: 'Matches with a climb', unit: '%', group: 'Climb', type: 'number' }, { key: 'liftsPartner', label: 'Can help a partner climb (seen, or said by a team)', group: 'Climb', type: 'yes' },
  ],
}
