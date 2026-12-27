// 2026 Rebuilt: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const CLIMB = { none: 0, failed: 0, L1: 10, L2: 20, L3: 30 }
const yes = (v) => v === 1, flag = (v) => (v === null || v === undefined ? null : v === 1)
const has = (list, word) => (list ?? '').split('|').includes(word)
// One fuel is one point. `auto` is the fuel in auto, `tele` the fuel in all of teleop, `climbed` the climb in auto (true, false or null).
const sheet = (r, auto, tele, climbed, n, more) => {
  const tower = climbed === null ? null : climbed ? 15 : 0, climb = r.endgame_climb === null ? null : CLIMB[r.endgame_climb] ?? null
  return { event: r.event, match: r.match, team: r.team, alliance: r.alliance, auto: auto === null || tower === null ? null : auto + tower, teleop: tele, endgame: climb,
    n: { autoFuel: auto, teleFuel: tele, climb, ...n }, ...more }
}
const crossing = (trench, bump) => (trench === null || bump === null ? null : trench && bump ? 'trench and bump' : trench ? 'only the trench' : bump ? 'only the bump' : 'neither')
const between = (v, low, high) => (v !== null && v >= low && v <= high ? v : null)
// the limit is 115 lb without bumpers and battery, so heavier numbers include them; far below 80 lb is not a real answer
const weight = (v) => between(v, 80, 115)

const SHOOTER = { turret: 'turret', double_turret: 'two turrets', single: 'fixed, 1 wide', fixed_1_wide: 'fixed, 1 wide', double: 'fixed, 2 wide', drum_2_wide: 'fixed, 2 wide', double_independent: 'fixed, 2 wide', fixed_2_wide: 'fixed, 2 wide',
  triple: 'fixed, 3 wide', drum_3_wide: 'fixed, 3 wide', triple_independent: 'fixed, 3 wide', fixed_3_wide: 'fixed, 3 wide', quad: 'fixed, 4 or 5 wide', drum_4_wide: 'fixed, 4 or 5 wide', quad_independent: 'fixed, 4 or 5 wide', fixed_4_wide: 'fixed, 4 or 5 wide', drum_5_wide: 'fixed, 4 or 5 wide', drum: 'drum, width not given', other: 'other' }
const DRIVE = { swerve: 'swerve', cots_swerve: 'swerve', custom_swerve: 'swerve', tank: 'tank', mecanum: 'mecanum' }
const CROSS = { both: 'trench and bump', bump: 'only the bump', trench: 'only the trench', trench_only_when_not_full: 'trench only when not full' }
const PASS = { center_line: 'middle of the field', far_neutral_zone: 'middle of the field', neutral_zone: 'middle of the field', neutral: 'middle of the field', opponent_alliance_zone: 'also the opponent’s zone', whole_field: 'also the opponent’s zone', 'neutral|opponent': 'also the opponent’s zone', opponent: 'also the opponent’s zone', none: 'does not pass' }
const LEVEL = { none: 'no climb', L1: 'level 1', L2: 'level 2', L3: 'level 3' }
const INDEXER = { roller_conveyor: 'rollers', belt_conveyor: 'belts', spindexer: 'spinning floor', twindexer: 'two spinning floors', dye_rotor: 'dye rotor', other: 'other' }
const HOPPER = { fixed: 'fixed', extends_horizontal: 'extends to the side', extends_vertical: 'extends upwards', extends_both: 'extends both ways' }
const pick = (words, v) => (v === null ? null : words[v] ?? null)
// a range becomes its middle; "over 100" and "30+" stay at their lower end
const middle = (low, high) => (low === null ? null : high === null ? low : (low + high) / 2)
const band = (v) => { if (v === null) return null; const [low, high] = String(v).split('-'); return middle(parseFloat(low), high ? +high : null) }
// Two sides of 40 in are more than the frame rule allows, sides below 28 in were measured without bumpers.
const side = (v, other) => (other !== null && v + other > 74 ? null : between(v, 28, 40))

export default {
  year: 2026,
  scouting: [
    { id: 'narwhals', by: 'FRC 3128 Aluminum Narwhals', file: 'scouting_3128.csv',
      sheet: (r) => sheet(r, r.auto_fuel_scored_est, r.tele_fuel_scored_est, flag(r.auto_climb), { passed: r.tele_feeds, accuracy: r.tele_accuracy === null ? null : 100 * r.tele_accuracy, defending: r.defending_seconds }, {
        // half a minute is about a fifth of teleop; shorter stops are common and often only a short jam
        scout: r.scouter, trouble: r.out_of_action_seconds === null ? null : r.out_of_action_seconds >= 30 ? ['could not play for 30 s or more'] : [],
        defense: r.defending_seconds === null ? null : r.defending_seconds >= 30, crossed: crossing(flag(r.crosses_trench), flag(r.crosses_bump)), passes: r.tele_feeds === null ? null : r.tele_feeds >= 30,
      }) },
    { id: 'stealth', by: 'FRC 4089 Stealth Robotics', file: 'scouting_4089.csv',
      sheet: (r) => { const defending = r.contact_defense_seconds + r.camping_defense_seconds
        return sheet(r, r.auto_fuel, r.tele_fuel, r.auto_climb === 'success', { passed: r.fuel_fed, defending }, {
          trouble: r.roles === null ? null : has(r.roles, 'immobile') ? ['did not move'] : [], defense: defending >= 30, passes: r.fuel_fed >= 30,
          crossed: { both: 'trench and bump', trench: 'only the trench', bump: 'only the bump', none: 'neither' }[r.field_traversal], moving: yes(r.shoots_on_move), stuck: r.beached !== 'none',
        }) } },
    { id: 'spartan', by: 'FRC 997 Spartan Robotics', file: 'scouting_997.csv',
      sheet: (r) => sheet(r, r.auto_fuel, r.tele_fuel, flag(r.auto_climb), { accuracy: r.auto_fuel + r.tele_fuel > 0 ? r.accuracy_pct : null }, {
        scout: r.scouter, noShow: flag(r.no_show), trouble: [yes(r.died) && 'stopped working', yes(r.tipped) && 'tipped over'].filter(Boolean),
        defense: flag(r.played_defense), crossed: crossing(flag(r.under_trench), flag(r.over_bump)),
      }) },
    { id: 'sciborgs', by: 'FRC 4061 SciBorgs', file: 'scouting_4061.csv',
      sheet: (r) => { const full = yes(r.fully_scouted), tactics = ['ramming', 'blocking', 'pushing', 'herding'].some((t) => has(r.defense_tactics, t))
        return sheet({ ...r, endgame_climb: full ? r.endgame_climb : null }, full ? r.auto_fuel : null, full ? r.tele_fuel : null, full ? flag(r.auto_climb) : null, { autoTrips: r.auto_neutral_entries }, {
          trouble: r.dead_robot === null ? null : [yes(r.dead_robot) && 'stopped working', r.broken_subsystem && `broken ${r.broken_subsystem}`].filter(Boolean),
          // an empty answer does not prove that the robot did not defend
          defense: yes(r.defense_only) || tactics ? true : null,
        }) } },
    { id: 'cyberknights', by: 'FRC 195 CyberKnights', file: 'scouting_195.csv',
      sheet: (r) => sheet(r, r.auto_fuel, r.tele_fuel, r.auto_climb === null ? null : r.auto_climb === 'success', { autoTrips: r.auto_neutral_trips }, {
        noShow: flag(r.no_show), trouble: r.broke_down === null ? null : [yes(r.broke_down) && 'broke down', yes(r.subsystem_broke) && 'a part broke'].filter(Boolean),
        defense: flag(r.played_defense), stuck: flag(r.beached), passes: r.neutral_shuttles === null ? null : r.neutral_shuttles + r.opponent_zone_shuttles > 0,
      }) },
  ],
  notes: [
    'One fuel is one point. Scouts count the fuel of all of teleop together, so the last 30 seconds are part of the teleop points and the endgame points are only the climb.',
    'Scouts could not see whether every fuel counted: fuel shot into a hub that is switched off gives no points. The official numbers also contain fuel thrown in by human players.',
    'FRC 4061 counts much less fuel than the others (about 72% of the official score). Use its numbers to compare robots, not as real points.',
    'FRC 3128 guessed shots and accuracy, so its fuel is an estimate. The points are empty where the accuracy was not written down.',
    'FRC 4089 has several reports for most robots, and the page uses their average. One report that saw a robot stand still is enough to count the match as trouble.',
    'Climbs in auto are not compared with the official results, because they were rare. At the Pacific Northwest District Championship there were 12: FRC 4089 saw 10 of them, FRC 997 saw 4 and FRC 4061 saw 1.',
    'FRC 4061 wrote down defense only when it saw some. For its scouting, "3 of 3 matches" means three matches with defense, not that the robot always defended.',
    'Getting stuck on fuel or on the bump is listed under robot design, not under trouble, because the files do not say for how long.',
    'Pit answers are what teams said about their own robots. Ranges were changed to their middle.',
  ],
  // the numbers on a sheet: `most` is the most one robot can really do in a match, `main` is the number used to compare scouts
  fields: [
    { key: 'teleFuel', label: 'Teleop fuel', most: 550, step: 60, main: true },
    { key: 'autoFuel', label: 'Auto fuel', most: 130, step: 12 },
    { key: 'passed', label: 'Fuel passed', most: 350, step: 60 },
    { key: 'accuracy', label: 'Accuracy in percent', most: 100, step: 20 },
    { key: 'autoTrips', label: 'Auto trips to the middle', most: 5 },
    { key: 'defending', label: 'Seconds of defense', most: 145, step: 35 },
  ],
  // the same numbers in the official results of an alliance (matches.csv)
  checks: [
    { key: 'teleFuel', label: 'Teleop fuel', official: (m) => (m.transition_fuel === null ? null : m.transition_fuel + m.first_shift_fuel + m.second_shift_fuel + m.endgame_fuel), step: 40 },
    { key: 'autoFuel', label: 'Auto fuel', official: (m) => m.auto_fuel, step: 12 },
    { key: 'climb', label: 'Endgame climb points', official: (m) => m.endgame_tower, step: 3 },
  ],
  // what a rating is made of (teams.csv), for the question why a robot is good
  parts: [
    { key: 'auto_fuel_epa', label: 'Auto fuel', unit: 'points' }, { key: 'auto_tower_epa', label: 'Auto climb', unit: 'points' },
    { key: 'transition_fuel_epa', label: 'Fuel in the first 10 seconds of teleop', unit: 'points' }, { key: 'first_shift_fuel_epa', label: 'Fuel in the first shift with the hub on', unit: 'points' }, { key: 'second_shift_fuel_epa', label: 'Fuel in the second shift with the hub on', unit: 'points' },
    { key: 'endgame_fuel_epa', label: 'Fuel in the last 30 seconds', unit: 'points' }, { key: 'endgame_tower_epa', label: 'Endgame climb', unit: 'points' },
  ],
  pits: [
    { by: 'FRC 3128 Aluminum Narwhals', file: 'pit_3128.csv', robot: (r) => ({
      drivetrain: pick(DRIVE, r.drivetrain), motors: r.drive_motors?.includes('|') ? 'mixed' : r.drive_motors, experience: r.driver_experience, crosses: crossing(flag(r.crosses_trench), flag(r.crosses_bump)), weight: weight(r.weight_lb),
      hopper: r.hopper_capacity, outpost: r.intake_outpost, depot: r.intake_depot, shooter: pick(SHOOTER, r.shooter), speed: r.balls_per_second, autoAlign: r.auto_align, passing: pick(PASS, r.feeds_from), climb: pick(LEVEL, r.climb_max), autoClimb: r.climbs_auto_l1,
    }) },
    { by: 'FRC 1676 and other teams', file: 'pit_1676.csv', robot: (r) => ({
      drivetrain: pick(DRIVE, r.drivetrain), crosses: pick(CROSS, r.obstacles), weight: weight(r.weight_lb), bumperWeight: between(r.bumper_weight_lb, 8, 25), height: r.height_in, low: r.height_in === null ? null : r.height_in < 22.25 ? 1 : 0,
      widthBumpers: side(r.width_with_bumpers_in, r.length_with_bumpers_in), lengthBumpers: side(r.length_with_bumpers_in, r.width_with_bumpers_in),
      intake: pick({ over_bumper: 'over the bumper', through_bumper: 'through the bumper' }, r.intake), hopperKind: pick(HOPPER, r.hopper), hopper: between(middle(r.hopper_capacity_min, r.hopper_capacity_max), 10, 100), outpost: r.fuel_source === null ? null : r.fuel_source === 'floor' ? 0 : 1,
      indexer: pick(INDEXER, r.indexer), shooter: pick(SHOOTER, r.shooter), hood: r.hood === null ? null : r.hood === 'fixed' ? 0 : 1, speed: band(r.bps_band), anywhere: r.scoring_range === null || r.scoring_range === 'other' ? null : r.scoring_range === 'whole_alliance_zone' ? 1 : 0,
      passing: pick(PASS, r.passing), sweeps: r.neutral_auto_sweeps, autoDepot: r.alliance_auto_depot, autoOutpost: r.alliance_auto_outpost, climb: pick(LEVEL, r.endgame_climb), autoClimb: r.auto_climb,
    }) },
    { by: 'Pacific Northwest crews (FRC 997, 4061, 4089, 4488)', file: 'pit_pnw.csv', robot: (r) => ({
      drivetrain: pick(DRIVE, r.drivetrain), crosses: pick(CROSS, r.field_traversal), weight: weight(r.weight_lb), hopper: between(r.hopper_capacity, 10, 100), shooter: pick(SHOOTER, r.shooter), speed: r.balls_per_second, passing: pick(PASS, r.passes_from), climb: pick(LEVEL, r.climb_max),
    }) },
  ],
  // what scouts saw a robot do, from its observations: works for robots without a pit sheet too
  observed: (g) => {
    // only the sheets that answer the question count, and a robot needs three of them
    const often = (f, limit) => { const v = g.map(f).filter((x) => x !== null && x !== undefined); return v.length < 3 ? null : v.filter(Boolean).length / v.length >= limit ? 1 : 0 }
    const count = (k, low) => (r) => (r.n[k] === null || r.n[k] === undefined ? null : r.n[k] >= low)
    const trench = often((r) => (r.crossed ? r.crossed.includes('trench') : null), 0.25), bump = often((r) => (r.crossed ? r.crossed.includes('bump') : null), 0.25)
    return { seenAuto: often(count('autoFuel', 20), 0.5), seenTele: often(count('teleFuel', 100), 0.5), seenPass: often((r) => count('passed', 30)(r) ?? r.passes, 0.5), seenCross: crossing(trench, bump), seenMoving: often((r) => r.moving, 0.25),
      seenClimb: often(count('climb', 5), 0.25), seenStuck: often((r) => r.stuck, 0.25),
      // 5 points: at least half of the sheets for a match say level 1. Seconds are an average too, one of many reports is not enough.
      // 4061 only wrote down when a robot defended, so its sheets would make every robot a defender
      seenDefense: often((r) => count('defending', 30)(r) ?? (r.source === 'sciborgs' ? null : r.defense), 1 / 3) }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'motors', label: 'Drive motors', group: 'Drive', type: 'choice' }, { key: 'crosses', label: 'Says it can cross', group: 'Drive', type: 'choice' }, { key: 'seenCross', label: 'Seen crossing', group: 'Drive', type: 'choice' },
    { key: 'seenStuck', label: 'Seen getting stuck in a quarter of its matches', group: 'Drive', type: 'yes' }, { key: 'seenDefense', label: 'Seen defending in a third of its matches', group: 'Drive', type: 'yes' }, { key: 'experience', label: 'Driver experience, probably in years', unit: 'years', group: 'Drive', type: 'number' },
    { key: 'weight', label: 'Weight without bumpers and battery (the team’s answer)', unit: 'lb', group: 'Size', type: 'number' }, { key: 'bumperWeight', label: 'Weight of the bumpers', unit: 'lb', group: 'Size', type: 'number' }, { key: 'height', label: 'Height', unit: 'in', group: 'Size', type: 'number' }, { key: 'low', label: 'Low enough for the trench (under 22.25 in)', group: 'Size', type: 'yes' }, { key: 'widthBumpers', label: 'Width with bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'lengthBumpers', label: 'Length with bumpers', unit: 'in', group: 'Size', type: 'number' },
    { key: 'intake', label: 'Intake', group: 'Intake', type: 'choice' }, { key: 'hopper', label: 'Fuel it can hold', unit: 'fuel', group: 'Intake', type: 'number' }, { key: 'hopperKind', label: 'Hopper', group: 'Intake', type: 'choice' }, { key: 'indexer', label: 'Moves fuel to the shooter with', group: 'Intake', type: 'choice' },
    { key: 'outpost', label: 'Takes fuel from the outpost', group: 'Intake', type: 'yes' }, { key: 'depot', label: 'Picks up fuel from the depot', group: 'Intake', type: 'yes' },
    { key: 'shooter', label: 'Shooter', group: 'Scoring', type: 'choice' }, { key: 'hood', label: 'Shooter angle can change', group: 'Scoring', type: 'yes' }, { key: 'speed', label: 'Shooting speed', unit: 'fuel per second', group: 'Scoring', type: 'number' }, { key: 'autoAlign', label: 'Lines up with the hub by itself', group: 'Scoring', type: 'yes' }, { key: 'anywhere', label: 'Scores from its whole alliance zone', group: 'Scoring', type: 'yes' }, { key: 'passing', label: 'Passes fuel from', group: 'Scoring', type: 'choice' },
    { key: 'sweeps', label: 'Trips through the middle in auto', unit: 'trips', group: 'Scoring', type: 'number' }, { key: 'autoDepot', label: 'Uses the depot in auto', group: 'Scoring', type: 'yes' }, { key: 'autoOutpost', label: 'Uses the outpost in auto', group: 'Scoring', type: 'yes' },
    { key: 'seenAuto', label: 'Seen scoring 20 or more fuel in auto in half of its matches', group: 'Scoring', type: 'yes' }, { key: 'seenTele', label: 'Seen scoring 100 or more fuel in teleop in half of its matches', group: 'Scoring', type: 'yes' }, { key: 'seenMoving', label: 'Seen shooting while driving in a quarter of its matches', group: 'Scoring', type: 'yes' }, { key: 'seenPass', label: 'Seen passing fuel in half of its matches', group: 'Scoring', type: 'yes' },
    { key: 'climb', label: 'Says it climbs to', group: 'Climb', type: 'choice' }, { key: 'autoClimb', label: 'Says it climbs in auto', group: 'Climb', type: 'yes' }, { key: 'seenClimb', label: 'Seen climbing in a quarter of its matches', group: 'Climb', type: 'yes' },
  ],
}
