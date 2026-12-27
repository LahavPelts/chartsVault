// 2016 Stronghold: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const sum = (...v) => (v.some((x) => x === null || x === undefined) ? null : v.reduce((a, b) => a + b, 0))
const yes = (v) => v === 1
const DEFENSES = ['portcullis', 'cheval_de_frise', 'moat', 'ramparts', 'drawbridge', 'sally_port', 'rock_wall', 'rough_terrain', 'low_bar']
// teleCross is the points for teleop crossings: each file counts them in its own way, see notes
const sheet = (r, { crossed, crossings, teleCross, ...more }) => {
  const auto = crossed === null || r.auto_reach === null ? null : crossed ? 10 : 2 * r.auto_reach, end = sum(r.challenge, r.scale) === null ? null : r.scale ? 15 : 5 * r.challenge
  return {
    event: r.event, match: r.match, team: r.team, alliance: r.alliance,
    auto: sum(auto, r.auto_high_made === null ? null : 10 * r.auto_high_made, r.auto_low_made === null ? null : 5 * r.auto_low_made),
    teleop: sum(teleCross, r.tele_high_made === null ? null : 5 * r.tele_high_made, r.tele_low_made === null ? null : 2 * r.tele_low_made), endgame: end,
    n: { boulders: sum(r.auto_high_made, r.auto_low_made, r.tele_high_made, r.tele_low_made), autoBoulders: sum(r.auto_high_made, r.auto_low_made), high: r.tele_high_made, low: r.tele_low_made, crossings, autoCross: crossed === null ? null : crossed ? 1 : 0, end }, ...more,
  }
}
const inside = (v, low, high) => (v !== null && v >= low && v <= high ? v : null)
/** Share of the matches where f is true, out of the matches where the sheet says something about it. */
const share = (g, value, f) => { const v = g.map(value).filter((x) => x !== null && x !== undefined); return v.length > 2 ? v.filter(f).length / v.length : null }
const often = (s, least) => (s === null ? null : s >= least ? 1 : 0)

export default {
  year: 2016,
  scouting: [
    { id: 'citrus', by: 'FRC 1678 Citrus Circuits', file: 'scouting_citrus1678.csv',
      sheet: (r) => sheet(r, {
        crossed: r.auto_cross_success === null ? null : r.auto_cross_success > 0, crossings: r.tele_cross_success, teleCross: r.tele_cross_success === null ? null : 3.75 * r.tele_cross_success,
        scout: r.scout, trouble: r.disabled === null ? null : [yes(r.disabled) && 'dead or missing at the start', yes(r.incapacitated) && 'stopped working'].filter(Boolean),
        // nearly every robot gets a 2. A 3 or 4 went to robots that scored little and did most of the shot blocking
        defense: r.tele_shots_blocked > 0 || r.rank_defense >= 3 ? true : r.rank_defense === null ? null : false,
        catA: sum(r.cat_a_unaffected, r.cat_a_slowed), floor: r.tele_ground_intakes, lowBar: null,
      }) },
    { id: 'cpr', by: 'FRC 3663 CPR', file: 'scouting_cpr3663.csv',
      sheet: (r) => {
        const auto = DEFENSES.map((d) => r[`auto_cross_${d}`]), tele = DEFENSES.map((d) => r[`tele_cross_${d}`])
        return sheet(r, {
          // the tick fits the official results better than the crossings written down for each defense
          crossed: r.auto_cross === null ? null : yes(r.auto_cross), crossings: sum(...tele), teleCross: sum(...tele) === null ? null : 5 * sum(...tele.map((v) => Math.min(v, 2))),
          noShow: yes(r.no_show), trouble: r.dead_bot === null ? null : yes(r.dead_bot) ? ['did not work'] : [],
          catA: sum(auto[0], auto[1], tele[0], tele[1]), floor: null, lowBar: sum(auto[8], tele[8]),
        })
      } },
  ],
  notes: [
    'Only two crossings of each defense give points to an alliance, but scouts wrote down all of them. In the FRC 1678 sheets a teleop crossing counts as 3.75 points instead of 5, because about one in four came too late to pay. In the FRC 3663 sheets a robot gets 5 points for at most two crossings of the same defense.',
    'Breach and capture belong to the whole alliance, so they are not in a robot’s points.',
    'No scout wrote "played defense". For FRC 1678 it means that the robot blocked a shot, or that the senior scout ranked its defense 3 or 4. FRC 3663 did not record defense.',
    'FRC 1678 has one box for a robot that was dead or missing at the start. We cannot tell the two apart, so a missing robot counts as a match with 0 points.',
    'FRC 3663 saw no robot scale, but the official results have two scales in those matches.',
    'Pit sheets have no drivetrain type or motors, and sizes only for the Central Valley Regional.',
  ],
  // the numbers on a sheet: `most` is the most one robot can really do in a match, `main` is the number used to compare scouts
  fields: [
    { key: 'boulders', label: 'Boulders scored', most: 16, main: true },
    { key: 'autoBoulders', label: 'Boulders scored in auto', most: 3 },
    { key: 'high', label: 'Teleop high goals', most: 14 },
    { key: 'low', label: 'Teleop low goals', most: 12 },
    { key: 'crossings', label: 'Teleop crossings', most: 12 },
  ],
  // the same numbers in the official results of an alliance (matches.csv)
  checks: [
    { key: 'boulders', label: 'Boulders scored', official: (m) => m.boulders },
    { key: 'autoBoulders', label: 'Boulders scored in auto', official: (m) => sum(m.auto_high_boulders, m.auto_low_boulders) },
    { key: 'high', label: 'Teleop high goals', official: (m) => m.teleop_high_boulders },
    { key: 'low', label: 'Teleop low goals', official: (m) => m.teleop_low_boulders },
    { key: 'autoCross', label: 'Robots that crossed in auto', official: (m) => (m.auto_crossing_points === null ? null : m.auto_crossing_points / 10) },
    { key: 'end', label: 'Endgame points', official: (m) => sum(m.challenge_points, m.scale_points), step: 5 },
  ],
  // what a rating is made of (teams.csv), for the question why a robot is good
  parts: [
    { key: 'auto_crossing_points_epa', label: 'Auto crossing', unit: 'points' }, { key: 'auto_reach_points_epa', label: 'Auto reach without crossing', unit: 'points' },
    { key: 'auto_high_boulders_epa', label: 'Auto high goals', unit: 'boulders' }, { key: 'auto_low_boulders_epa', label: 'Auto low goals', unit: 'boulders' },
    { key: 'teleop_crossing_points_epa', label: 'Teleop crossings', unit: 'points' }, { key: 'teleop_high_boulders_epa', label: 'Teleop high goals', unit: 'boulders' }, { key: 'teleop_low_boulders_epa', label: 'Teleop low goals', unit: 'boulders' },
    { key: 'challenge_points_epa', label: 'Parking on the tower ramp', unit: 'points' }, { key: 'scale_points_epa', label: 'Climbing the tower', unit: 'points' },
  ],
  pits: [
    { by: 'FRC 1678 Citrus Circuits', file: 'pit_citrus1678.csv', robot: (r) => ({
      wheels: r.wheels === 0 ? 'treads only' : [4, 6, 8, 10, 12].includes(r.wheels) ? `${r.wheels} wheels` : null,
      length: inside(r.drivebase_length_in, 15, 45), width: inside(r.drivebase_width_in, 15, 45),
      // more than 60 lb left would be a robot of less than half the limit
      weight: inside(r.available_weight_lb, 0, 60) === null ? null : 120 - r.available_weight_lb,
      release: inside(r.ball_release_height_in, 1, 60), addon: r.addon_rating,
    }) },
  ],
  // what scouts saw a robot do, from its observations: works for robots without a pit sheet too
  observed: (g) => {
    const high = share(g, (r) => r.n.high, (v) => v > 0), low = share(g, (r) => r.n.low, (v) => v > 0)
    return {
      goal: high === null || low === null ? null : high >= 0.4 && low >= 0.4 ? 'both goals' : high >= 0.4 ? 'high goal' : low >= 0.4 ? 'low goal' : 'rarely scores',
      seenFloor: often(share(g, (r) => r.floor, (v) => v >= 2), 0.5), seenCatA: often(share(g, (r) => r.catA, (v) => v > 0), 0.25), seenLowBar: often(share(g, (r) => r.lowBar, (v) => v > 0), 0.5),
      seenAutoCross: often(share(g, (r) => r.n.autoCross, (v) => v > 0), 0.75), seenAutoBoulder: often(share(g, (r) => r.n.autoBoulders, (v) => v > 0), 0.25),
      seenScale: often(share(g, (r) => r.n.end, (v) => v === 15), 0.25), seenDefense: often(share(g, (r) => r.defense, (v) => v), 0.25),
    }
  },
  design: [
    { key: 'wheels', label: 'Wheels', group: 'Drive', type: 'choice' },
    { key: 'seenCatA', label: 'Seen crossing the Portcullis or Cheval de Frise in at least 1 of 4 matches', group: 'Drive', type: 'yes' }, { key: 'seenLowBar', label: 'Seen driving under the Low Bar in most matches', group: 'Drive', type: 'yes' },
    { key: 'seenAutoCross', label: 'Seen crossing a defense in auto in at least 3 of 4 matches', group: 'Drive', type: 'yes' }, { key: 'seenDefense', label: 'Seen playing defense in at least 1 of 4 matches', group: 'Drive', type: 'yes' },
    { key: 'length', label: 'Drive base length, no bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'width', label: 'Drive base width, no bumpers', unit: 'in', group: 'Size', type: 'number' },
    { key: 'weight', label: 'Weight (120 lb limit minus what was left)', unit: 'lb', group: 'Size', type: 'number' }, { key: 'addon', label: 'Easy to add parts to (1 hard, 5 easy)', group: 'Size', type: 'number' },
    { key: 'seenFloor', label: 'Seen picking up 2 or more boulders from the floor in most matches', group: 'Intake', type: 'yes' },
    { key: 'goal', label: 'Goal it was seen scoring in', group: 'Scoring', type: 'choice' }, { key: 'release', label: 'Height where the boulder leaves the shooter', unit: 'in', group: 'Scoring', type: 'number' }, { key: 'seenAutoBoulder', label: 'Seen scoring a boulder in auto in at least 1 of 4 matches', group: 'Scoring', type: 'yes' },
    { key: 'seenScale', label: 'Seen climbing the tower in at least 1 of 4 matches', group: 'Climb', type: 'yes' },
  ],
}
