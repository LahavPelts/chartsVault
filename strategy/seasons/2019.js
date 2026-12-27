// 2019 Destination: Deep Space: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const sum = (...v) => (v.some((x) => x === null || x === undefined) ? null : v.reduce((a, b) => a + b, 0))
const CLIMB = [0, 3, 6, 12]
const yes = (v) => v === 1
const answer = (v) => (v === null ? null : yes(v))
/** All pieces of one kind in one part of the match, for example all('tele', 'hatch'). */
const all = (r, part, piece) => sum(r[`${part}_ship_${piece}`], ...['low', 'mid', 'high'].map((l) => r[`${part}_rocket_${piece}_${l}`]))
const rocketCargo = (r, part) => sum(r[`${part}_rocket_cargo_low`], r[`${part}_rocket_cargo_mid`], r[`${part}_rocket_cargo_high`])
const highest = (r) => ['low', 'mid', 'high'].reduce((best, l, i) => (['ss', 'tele'].some((p) => ['hatch', 'cargo'].some((k) => r[`${p}_rocket_${k}_${l}`] > 0)) ? i + 1 : best), 0)
const problems = (list) => (list.every(([v]) => v === null) ? null : list.filter(([v]) => yes(v)).map(([, what]) => what))
const sheet = (r, ss, more) => {
  const hatch = all(r, 'tele', 'hatch'), cargo = all(r, 'tele', 'cargo'), leave = yes(r.crossed_line) ? 3 * r.start_level : 0, climb = r.climb_level === null ? null : CLIMB[r.climb_level]
  return {
    event: r.event, match: r.match, team: r.team, alliance: r.alliance,
    auto: leave + 2 * ss.hatch + 3 * ss.cargo, teleop: 2 * hatch + 3 * cargo, endgame: climb,
    n: { hatches: hatch + ss.hatch, cargo: cargo + ss.cargo, rocketCargo: rocketCargo(r, 'tele') + ss.rocketCargo, ssPieces: ss.hatch + ss.cargo, leave, climb }, rocket: highest(r), level: r.climb_level, ...more,
  }
}
const sandstorm = (r) => ({ hatch: all(r, 'ss', 'hatch'), cargo: all(r, 'ss', 'cargo'), rocketCargo: rocketCargo(r, 'ss') })

export default {
  year: 2019,
  scouting: [
    { id: 'spartronics', by: 'FRC 4915 Spartronics', file: 'scouting_4915_pnw.csv',
      // the place of a sandstorm piece was not written down. Cargo in the sandstorm practically always went into the ship
      sheet: (r) => { const s = sheet(r, { hatch: r.ss_hatch, cargo: r.ss_cargo, rocketCargo: 0 }, {
        scout: r.scout, trouble: problems([[r.disabled, 'disabled'], [r.failure, 'broke down'], [r.tipped, 'tipped over']]),
        // a guess of the scout in steps of 10: it counts as defending from about a quarter of the match
        defense: r.defense_pct === null ? null : r.defense_pct >= 20,
      }); s.n.fouls = r.fouls; return s } },
    { id: 'arctos', by: 'FRC 6135 Arctos', file: 'scouting_6135_ontario.csv',
      sheet: (r) => sheet(r, sandstorm(r), {
        trouble: problems([[r.broke, 'broke down'], [r.tipped, 'tipped over']]), floorHatch: answer(r.floor_hatch),
        // seconds on the side of the opponents: less than 30 can be driving past or one push
        defense: r.defense_sec === null ? null : r.defense_sec >= 30,
      }) },
    { id: 'ozone', by: 'FRC 4611 OZone', file: 'scouting_4611_ohcl.csv',
      sheet: (r) => sheet(r, sandstorm(r), {
        scout: r.scout, noShow: r.showed_up === 0, trouble: problems([[r.failed, 'broke down']]), defense: answer(r.defended), floorHatch: answer(r.ground_hatch), floorCargo: answer(r.ground_cargo),
      }) },
  ],
  notes: [
    'Panels and cargo placed in the sandstorm are in a robot’s auto points here. The official auto score has only the points for leaving the HAB, and counts these pieces in teleop.',
    'Cargo that was in the cargo ship before the match scores for the alliance, but no robot placed it. So three robots together usually have fewer points than the official score, and only cargo in the rockets is compared with the official result.',
    'The three teams wrote down defense in different ways: percent of the match, seconds, or yes and no. Compare robots only with robots at the same event.',
    'The off-season event 2019onha3 has no official results, so its robots have no rating and its sheets cannot be checked.',
    'Only the Buckeye Regional has pit sheets. They ask for the drivetrain, but not for size, weight or motors.',
  ],
  fields: [
    { key: 'hatches', label: 'Hatch panels', most: 12, main: true },
    { key: 'cargo', label: 'Cargo', most: 12 },
    { key: 'rocketCargo', label: 'Cargo in the rockets', most: 10 },
    { key: 'ssPieces', label: 'Sandstorm pieces', most: 3 },
    { key: 'fouls', label: 'Fouls', most: 8 },
  ],
  checks: [
    { key: 'hatches', label: 'Hatch panels', official: (m) => sum(m.ship_hatch, m.rocket_hatch_low, m.rocket_hatch_mid, m.rocket_hatch_high) },
    { key: 'rocketCargo', label: 'Cargo in the rockets', official: (m) => sum(m.rocket_cargo_low, m.rocket_cargo_mid, m.rocket_cargo_high) },
    { key: 'leave', label: 'Points for leaving the HAB', official: (m) => m.sandstorm_points, step: 3 },
    { key: 'climb', label: 'Climb points', official: (m) => m.hab_climb_points, step: 3 },
  ],
  parts: [
    { key: 'sandstorm_points_epa', label: 'Leaving the HAB', unit: 'points' }, { key: 'hab_climb_points_epa', label: 'Climb', unit: 'points' },
    { key: 'ship_hatch_epa', label: 'Panels on the cargo ship', unit: 'panels' }, { key: 'ship_cargo_epa', label: 'Cargo in the cargo ship', unit: 'cargo' },
    { key: 'rocket_hatch_low_epa', label: 'Panels low on the rocket', unit: 'panels' }, { key: 'rocket_hatch_mid_epa', label: 'Panels in the middle of the rocket', unit: 'panels' }, { key: 'rocket_hatch_high_epa', label: 'Panels on top of the rocket', unit: 'panels' },
    { key: 'rocket_cargo_low_epa', label: 'Cargo low in the rocket', unit: 'cargo' }, { key: 'rocket_cargo_mid_epa', label: 'Cargo in the middle of the rocket', unit: 'cargo' }, { key: 'rocket_cargo_high_epa', label: 'Cargo on top of the rocket', unit: 'cargo' },
  ],
  pits: [
    { by: 'FRC 4611 OZone', file: 'pit_4611_ohcl.csv', robot: (r) => ({
      drivetrain: r.drivetrain === 'unclear' ? null : r.drivetrain, reach: yes(r.reach_high) ? 'high' : yes(r.reach_mid) ? 'middle' : yes(r.reach_low) ? 'low' : null,
      floorCargo: r.ground_cargo, floorHatch: r.ground_hatch, climb: r.climb_max === null ? null : `level ${r.climb_max}`,
      lift: r.lift_2 === null && r.lift_3 === null ? null : yes(r.lift_2) || yes(r.lift_3) ? 1 : 0, wantsDefense: r.defense_focus, cycle: r.claimed_cycle_sec, driver: r.driver_years,
    }) },
  ],
  observed: (g) => {
    const share = (f, rows = g) => rows.filter(f).length / rows.length, most = (f) => (share(f) >= 0.5 ? 1 : 0)
    // seen in two matches: one tick can be a mistake
    const twice = (k) => { const v = g.filter((r) => r[k] !== null && r[k] !== undefined); return v.length < 3 ? null : v.filter((r) => r[k]).length >= 2 ? 1 : 0 }
    const panels = g.reduce((a, r) => a + r.n.hatches, 0), cargo = g.reduce((a, r) => a + r.n.cargo, 0), climbs = g.filter((r) => r.level !== null), defense = g.filter((r) => r.defense !== null)
    return {
      seenRocket: panels + cargo < 5 ? null : ['mostly the cargo ship', 'low', 'middle', 'high'][[3, 2, 1].find((l) => share((r) => r.rocket >= l) >= 1 / 3) ?? 0],
      seenPiece: panels + cargo < 5 ? null : panels >= 2 * cargo ? 'mostly panels' : cargo >= 2 * panels ? 'mostly cargo' : 'both',
      seenFloorHatch: twice('floorHatch'), seenFloorCargo: twice('floorCargo'),
      seenSandstorm: most((r) => r.n.ssPieces > 0), seenLevel2: most((r) => r.n.leave === 6),
      seenClimb: climbs.length < 3 ? null : ['none', 'level 1', 'level 2', 'level 3'][[3, 2, 1].find((l) => share((r) => r.level >= l, climbs) >= 0.5) ?? 0],
      seenDefense: defense.length < 3 ? null : share((r) => r.defense, defense) >= 1 / 3 ? 1 : 0,
    }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'driver', label: 'Experience of the driver', unit: 'years', group: 'Drive', type: 'number' },
    { key: 'wantsDefense', label: 'Wants to play defense', group: 'Drive', type: 'choice' }, { key: 'seenDefense', label: 'Seen defending in a third of its matches', group: 'Drive', type: 'yes' },
    { key: 'floorCargo', label: 'Says it picks up cargo from the floor', group: 'Intake', type: 'yes' }, { key: 'floorHatch', label: 'Says it picks up panels from the floor', group: 'Intake', type: 'yes' },
    { key: 'seenFloorCargo', label: 'Seen picking up cargo from the floor', group: 'Intake', type: 'yes' }, { key: 'seenFloorHatch', label: 'Seen picking up panels from the floor', group: 'Intake', type: 'yes' },
    { key: 'reach', label: 'Highest rocket level it says it reaches', group: 'Scoring', type: 'choice' }, { key: 'seenRocket', label: 'Highest rocket level seen in a third of its matches', group: 'Scoring', type: 'choice' },
    { key: 'seenPiece', label: 'What it scores', group: 'Scoring', type: 'choice' }, { key: 'cycle', label: 'Time for one cycle, as told by the team', unit: 's', group: 'Scoring', type: 'number' },
    { key: 'seenSandstorm', label: 'Seen placing a piece in the sandstorm in most matches', group: 'Scoring', type: 'yes' }, { key: 'seenLevel2', label: 'Seen leaving from HAB level 2 in most matches', group: 'Scoring', type: 'yes' },
    { key: 'climb', label: 'Highest climb it says it can do', group: 'Climb', type: 'choice' }, { key: 'lift', label: 'Says it can lift a partner', group: 'Climb', type: 'yes' }, { key: 'seenClimb', label: 'Climb it reaches in half of its matches', group: 'Climb', type: 'choice' },
  ],
}
