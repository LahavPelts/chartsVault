// 2022 Rapid React: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const CLIMB = { none: 0, failed: 0, low: 4, mid: 6, high: 10, traversal: 15 }
const RUNGS = ['none', 'low', 'mid', 'high', 'traversal']
const yes = (v) => v === 1
const sheet = (r, c, more) => ({
  event: r.event, match: r.match, team: r.team, alliance: r.alliance,
  auto: 2 * r.taxi + c.autoPoints, teleop: 2 * c.upper + c.lower, endgame: CLIMB[r.climb],
  n: { autoCargo: c.auto, teleCargo: c.upper + c.lower, upper: c.upper, taxi: 2 * r.taxi, climb: CLIMB[r.climb] }, rung: RUNGS.indexOf(r.climb), ...more,
})
// nothing was filled in: the robot was missing or the form was not used, so this is not a robot with 0 points
const blank = (r) => !r.taxi && !r.auto_cycles && !r.teleop_cycles && r.climb === 'none' && !r.played_defense && !r.broke_down
const between = (v, low, high) => (v >= low && v <= high ? v : null)

export default {
  year: 2022,
  scouting: [
    { id: 'wildstang', by: 'FRC 111 WildStang', file: 'scouting_wildstang.csv',
      sheet: (r) => {
        if (blank(r)) return { event: r.event, match: r.match, team: r.team, alliance: r.alliance }
        const s = sheet(r, { auto: r.auto_high_made + r.auto_low_made, autoPoints: r.auto_cargo_points, upper: r.teleop_high_made, lower: r.teleop_low_made }, {
          trouble: yes(r.broke_down) ? ['broke down'] : [], defense: yes(r.played_defense), upperMissed: r.teleop_high_missed })
        s.n.autoCycles = r.auto_cycles
        // the scout stayed on the auto page in teleop: nobody knows which balls were auto, so there are no points and no ball counts
        return r.auto_cycles >= 5 ? { ...s, auto: null, teleop: null, n: { ...s.n, autoCargo: null, teleCargo: null, upper: null } } : s
      } },
    { id: 'avenger', by: 'FRC 7451 AvengerRobotics', file: 'scouting_avenger7451.csv',
      // the hub in auto was not written down: we take the hub the robot used more in teleop of the same match, and the upper hub if that is a tie
      sheet: (r) => sheet(r, { auto: r.auto_cargo, autoPoints: (r.teleop_low_made > r.teleop_high_made ? 2 : 4) * r.auto_cargo, upper: r.teleop_high_made, lower: r.teleop_low_made }, { trouble: yes(r.failure) ? ['failure ticked'] : [] }) },
  ],
  notes: [
    'FRC 7451 did not write down which hub a ball went into in auto. We take the hub this robot used more in teleop of the same match, so these auto points are an estimate.',
    'In the FRC 7451 file a 0 can also mean that the scout left the field empty. Its box “failure” is not explained by the team, but it fits robots that broke down.',
    'The official auto cargo also has the balls thrown by human players, which are not in a robot’s points.',
    'WildStang lost count of some balls in fast matches, most of all in the Newton Division. Compare robots with others at the same event.',
    'On 16 WildStang sheets the scout probably stayed on the auto page during teleop. They are marked as odd and have no points, because we do not know which balls were scored in auto.',
    'Six WildStang sheets are completely empty: the robot was missing or the form was not used. They do not count as matches with 0 points.',
    'The pit form does not ask whether size and weight are with bumpers. Sizes and weights above the limit for a robot without bumpers are left out.',
    'Only WildStang wrote down misses and defense, so a hit rate and defense are missing for the events in Georgia.',
  ],
  fields: [
    { key: 'teleCargo', label: 'Teleop cargo', most: 30, main: true },
    { key: 'upper', label: 'Teleop cargo in the upper hub', most: 30 },
    { key: 'autoCargo', label: 'Auto cargo', most: 7 },
    { key: 'autoCycles', label: 'Auto cycles', most: 4 },
  ],
  checks: [
    { key: 'teleCargo', label: 'Teleop cargo', official: (m) => (m.teleop_cargo_lower === null ? null : m.teleop_cargo_lower + m.teleop_cargo_upper) },
    { key: 'upper', label: 'Teleop cargo in the upper hub', official: (m) => m.teleop_cargo_upper },
    { key: 'autoCargo', label: 'Auto cargo', official: (m) => (m.auto_cargo_lower === null ? null : m.auto_cargo_lower + m.auto_cargo_upper) },
    { key: 'taxi', label: 'Taxi points', official: (m) => m.auto_taxi_points, step: 2 },
    { key: 'climb', label: 'Climb points', official: (m) => m.hangar_points, step: 5 },
  ],
  parts: [
    { key: 'auto_taxi_points_epa', label: 'Taxi', unit: 'points' }, { key: 'auto_cargo_upper_epa', label: 'Auto cargo in the upper hub', unit: 'balls' }, { key: 'auto_cargo_lower_epa', label: 'Auto cargo in the lower hub', unit: 'balls' },
    { key: 'teleop_cargo_upper_epa', label: 'Teleop cargo in the upper hub', unit: 'balls' }, { key: 'teleop_cargo_lower_epa', label: 'Teleop cargo in the lower hub', unit: 'balls' }, { key: 'hangar_points_epa', label: 'Climb', unit: 'points' },
  ],
  pits: [
    { by: 'FRC 111 WildStang', file: 'pit_wildstang.csv', robot: (r) => {
      // at the Central Illinois Regional a robot without any measurement has only the default answers of the form
      const asked = r.event !== '2022ilpe' || r.weight_lb !== null || r.length_in !== null || r.width_in !== null, told = (v) => (asked ? v : null)
      // the rules allowed 120 in around the frame: a bigger robot was measured with bumpers, or it is a typing mistake
      const length = between(r.length_in, 15, 45), width = between(r.width_in, 15, 45), fits = length === null || width === null || length + width <= 60
      return {
        drivetrain: r.drivetrain === 'other' ? null : r.drivetrain?.replace('west_coast', 'west coast tank'), motors: r.drive_motor_type, motorCount: between(r.drive_motor_count, 2, 8),
        weight: between(r.weight_lb, 40, 125), length: fits ? length : null, width: fits ? width : null, height: between(r.start_height_in, 15, 52),
        floor: told(r.floor_pickup), sorting: r.color_sorting, shooter: told(r.shooter_type), turret: r.turret,
        upperHub: r.high_goal, lowerHub: r.low_goal, fender: r.fender_shot, tarmac: r.tarmac_shot, launchPad: r.launch_pad_shot, climb: told(r.climb_capability),
      }
    } },
  ],
  observed: (all) => {
    const g = all.filter((r) => r.total !== null)
    if (g.length < 3) return {}
    const share = (f, rows = g) => rows.filter(f).length / rows.length, count = (f) => g.reduce((a, r) => a + f(r), 0)
    const upper = count((r) => r.n.upper), cargo = count((r) => r.n.teleCargo), shots = upper + count((r) => r.upperMissed ?? NaN), defense = g.filter((r) => r.defense !== null)
    return {
      seenHub: cargo < 5 ? null : upper >= 0.8 * cargo ? 'upper hub' : upper <= 0.2 * cargo ? 'lower hub' : 'both hubs',
      hitRate: shots >= 20 ? Math.round(100 * upper / shots) : null, // fewer than 20 shots say little
      seenAuto2: share((r) => r.n.autoCargo >= 2) >= 0.5 ? 1 : 0, seenAuto4: share((r) => r.n.autoCargo >= 4) >= 1 / 3 ? 1 : 0,
      seenClimb: RUNGS[[4, 3, 2, 1].find((l) => share((r) => r.rung >= l) >= 0.5) ?? 0],
      seenDefense: defense.length < 3 ? null : share((r) => r.defense, defense) >= 1 / 3 ? 1 : 0,
    }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'motors', label: 'Drive motors', group: 'Drive', type: 'choice' }, { key: 'motorCount', label: 'Number of drive motors', group: 'Drive', type: 'choice' },
    { key: 'seenDefense', label: 'Seen defending in a third of its matches', group: 'Drive', type: 'yes' },
    { key: 'weight', label: 'Weight, as told by the team', unit: 'lb', group: 'Size', type: 'number' }, { key: 'length', label: 'Length, as told by the team', unit: 'in', group: 'Size', type: 'number' }, { key: 'width', label: 'Width, as told by the team', unit: 'in', group: 'Size', type: 'number' }, { key: 'height', label: 'Height at the start', unit: 'in', group: 'Size', type: 'number' },
    { key: 'floor', label: 'Picks up cargo from the floor', group: 'Intake', type: 'yes' }, { key: 'sorting', label: 'Sorts cargo by colour', group: 'Intake', type: 'yes' },
    { key: 'shooter', label: 'Kind of shooter', group: 'Scoring', type: 'choice' }, { key: 'turret', label: 'Has a turret', group: 'Scoring', type: 'yes' },
    { key: 'upperHub', label: 'Says it scores in the upper hub', group: 'Scoring', type: 'yes' }, { key: 'lowerHub', label: 'Says it scores in the lower hub', group: 'Scoring', type: 'yes' },
    { key: 'fender', label: 'Says it shoots from the fender', group: 'Scoring', type: 'yes' }, { key: 'tarmac', label: 'Says it shoots from the tarmac', group: 'Scoring', type: 'yes' }, { key: 'launchPad', label: 'Says it shoots from the launch pad', group: 'Scoring', type: 'yes' },
    { key: 'seenHub', label: 'Hub it scores in', group: 'Scoring', type: 'choice' }, { key: 'hitRate', label: 'Hit rate in the upper hub', unit: '%', group: 'Scoring', type: 'number' },
    { key: 'seenAuto2', label: 'Seen scoring 2 or more balls in auto in most matches', group: 'Scoring', type: 'yes' }, { key: 'seenAuto4', label: 'Seen scoring 4 or more balls in auto in a third of its matches', group: 'Scoring', type: 'yes' },
    { key: 'climb', label: 'Highest rung it says it reaches', group: 'Climb', type: 'choice' }, { key: 'seenClimb', label: 'Rung it reaches in half of its matches', group: 'Climb', type: 'choice' },
  ],
}
