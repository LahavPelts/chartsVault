// 2017 Steamworks: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const share = (g, f) => g.filter(f).length / g.length
const often = (g, f, least) => (share(g, f) >= least ? 1 : 0)
const STARTS = { boiler_side: 'boiler side', center: 'center', loading_side: 'loading side' }

export default {
  year: 2017,
  scouting: [
    { id: 'calb', by: 'FRC 4201 Vitruvian Bots (most likely)', file: 'scouting_calb4201.csv',
      sheet: (r) => {
        // the tick for the base line is often missing, but a robot that delivered a gear in auto must have crossed it
        const crossed = r.auto_cross || r.auto_gear ? 1 : 0
        return {
          event: r.event, match: r.match, team: r.team, alliance: r.alliance, scout: r.scouter,
          // points for gears are estimates, see notes
          auto: 5 * crossed + 40 * r.auto_gear + r.auto_kpa, teleop: 10 * r.teleop_gears, endgame: 50 * r.climb,
          n: { climb: r.climb, gears: r.teleop_gears, autoGear: r.auto_gear, autoKpa: r.auto_kpa, crossed }, start: STARTS[r.start_position] ?? null,
        }
      } },
  ],
  notes: [
    'Rotors belong to the whole alliance, so points for gears are estimates. A teleop gear counts as 10 points: 12 gears start three more rotors of 40 points. An auto gear counts as 40 points: a rotor started in auto is worth 60, but only about two in three alliances with an auto gear got one.',
    'The first teleop rotor needs no gear from a robot, so its 40 points are in nobody’s total.',
    'Nobody scouted fuel in teleop. A robot that shoots a lot is better than its points here, so look at the fuel parts of its rating.',
    'Scouts often forgot to tick the base line, so auto points are a little too low.',
    'The scouting covers matches 1 to 56 of 90 at one event, with 4 to 6 matches for each robot. There is no column for breakdowns or defense.',
    'The pit sheet says only one thing about the design: if the robot can pick up gears from the floor.',
  ],
  // the numbers on a sheet: `most` is the most one robot can really do in a match, `main` is the number used to compare scouts.
  // It is climbs, because the official results do not count gears one by one
  fields: [
    { key: 'climb', label: 'Climbs', most: 1, main: true },
    { key: 'gears', label: 'Teleop gears', most: 10 },
    { key: 'autoGear', label: 'Auto gears', most: 1 },
    { key: 'autoKpa', label: 'Auto pressure (kPa)', most: 50, step: 3 },
  ],
  // the same numbers in the official results of an alliance (matches.csv)
  checks: [
    { key: 'climb', label: 'Climbs', official: (m) => (m.takeoff_points === null ? null : m.takeoff_points / 50) },
    { key: 'autoKpa', label: 'Auto pressure (kPa)', official: (m) => (m.auto_fuel_high === null || m.auto_fuel_low === null ? null : Math.floor(m.auto_fuel_high + m.auto_fuel_low / 3)) },
    { key: 'crossed', label: 'Robots over the base line in auto', official: (m) => (m.auto_mobility_points === null ? null : m.auto_mobility_points / 5) },
  ],
  // what a rating is made of (teams.csv), for the question why a robot is good
  parts: [
    { key: 'auto_mobility_points_epa', label: 'Crossing the base line', unit: 'points' }, { key: 'auto_rotor_points_epa', label: 'Auto rotors', unit: 'points' }, { key: 'auto_fuel_high_epa', label: 'Auto high goal fuel', unit: 'balls' }, { key: 'auto_fuel_low_epa', label: 'Auto low goal fuel', unit: 'balls' },
    { key: 'teleop_rotor_points_epa', label: 'Teleop rotors', unit: 'points' }, { key: 'teleop_fuel_high_epa', label: 'Teleop high goal fuel', unit: 'balls' }, { key: 'teleop_fuel_low_epa', label: 'Teleop low goal fuel', unit: 'balls' },
    { key: 'takeoff_points_epa', label: 'Climbing', unit: 'points' },
  ],
  pits: [{ by: 'FRC 4201 Vitruvian Bots (most likely)', file: 'pit_calb4201.csv', robot: (r) => ({ floorGears: r.ground_gear_intake }) }],
  // what scouts saw a robot do, from its observations: this is most of what we know about the robots of this season
  observed: (g) => {
    const start = Object.values(STARTS).find((s) => share(g, (r) => r.start === s) > 0.5), gears = g.reduce((a, r) => a + r.n.gears, 0) / g.length
    return {
      start: start ?? 'changes', gearLevel: gears >= 2.5 ? '2.5 or more' : gears >= 1 ? '1 to 2.4' : 'less than 1', gearMatches: often(g, (r) => r.n.gears > 0, 0.8),
      seenAutoGear: often(g, (r) => r.n.autoGear > 0, 0.4), seenAutoFuel: often(g, (r) => r.n.autoKpa > 0, 0.4), seenClimb: often(g, (r) => r.n.climb > 0, 0.5),
    }
  },
  design: [
    { key: 'floorGears', label: 'Picks up gears from the floor', group: 'Intake', type: 'yes' },
    { key: 'gearLevel', label: 'Teleop gears seen per match', group: 'Scoring', type: 'choice' }, { key: 'gearMatches', label: 'Seen delivering a teleop gear in at least 4 of 5 matches', group: 'Scoring', type: 'yes' },
    { key: 'seenAutoGear', label: 'Seen delivering a gear in auto in at least 2 of 5 matches', group: 'Scoring', type: 'yes' }, { key: 'seenAutoFuel', label: 'Seen scoring fuel in auto in at least 2 of 5 matches', group: 'Scoring', type: 'yes' }, { key: 'start', label: 'Usual starting place', group: 'Scoring', type: 'choice' },
    { key: 'seenClimb', label: 'Seen climbing in half of its matches or more', group: 'Climb', type: 'yes' },
  ],
}
