// 2020 Infinite Recharge: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
// the alliance as the scout wrote it, so that a wrong colour is found
const sheet = (r) => ({
  event: r.event, match: r.match, team: r.team, alliance: r.alliance_as_scouted,
  auto: r.auto_points, teleop: r.tele_cell_points, endgame: r.endgame_points,
  n: { autoCells: r.auto_cells, teleCells: r.tele_cells, line: r.left_line, endgame: r.endgame_points },
  high: r.auto_outer + r.auto_inner + r.tele_outer + r.tele_inner, low: r.auto_bottom + r.tele_bottom, shots: r.shots, end: r.endgame, floor: r.intake_rating !== null,
  places: [r.shot_from_wall && 'against the wall', r.shot_from_near_side && 'half with the port', r.shot_from_far_side && 'half with the drivers'].filter(Boolean),
  trouble: r.disabled === null ? null : r.disabled ? ['fell over or did not work for most of the match'] : [],
  defense: r.played_defense === undefined || r.played_defense === null ? null : r.played_defense === 1,
})
// The 15 points for a level switch belong to the alliance. These totals are only possible with them; 50 can be both, so it is skipped.
const LEVEL = [40, 45, 65, 70, 90]
const withoutLevel = (v) => (v === null || v === 50 ? null : LEVEL.includes(v) ? v - 15 : v)

export default {
  year: 2020,
  scouting: [
    { id: 'mechanical', by: 'FRC 6328 Mechanical Advantage', file: 'scouting_6328_ctnct.csv', sheet },
    { id: 'chezy', by: 'FRC 6328 Mechanical Advantage, Chezy Champs 2021', file: 'scouting_6328_chezy2021.csv', sheet },
  ],
  notes: [
    'The 15 points for a level generator switch belong to the whole alliance, so they are not in a robot’s points.',
    'Control panel points are left out. They only count after an alliance has scored 29 power cells, and nobody earned them at Northern Connecticut.',
    'Chezy Champs (2021cc) was an off-season event in October 2021 with slightly different rules. It has no official files here, so its robots have no rating and its sheets cannot be checked against results. Do not compare it with the week 1 event.',
    'Scouts could not always tell the inner port from the outer port, so only the sum of both is checked.',
  ],
  fields: [
    { key: 'autoCells', label: 'Auto power cells', most: 13 },
    { key: 'teleCells', label: 'Teleop power cells', most: 50, main: true },
  ],
  checks: [
    { key: 'teleCells', label: 'Teleop power cells', official: (m) => m.teleop_cells_bottom + m.teleop_cells_outer + m.teleop_cells_inner },
    { key: 'autoCells', label: 'Auto power cells', official: (m) => m.auto_cells_bottom + m.auto_cells_outer + m.auto_cells_inner },
    { key: 'line', label: 'Robots that left the line', official: (m) => m.auto_init_line_points / 5 },
    { key: 'endgame', label: 'Hang and park points', official: (m) => withoutLevel(m.generator_points), step: 5 },
  ],
  parts: [
    { key: 'auto_init_line_points_epa', label: 'Leaving the line', unit: 'points' }, { key: 'auto_cells_outer_epa', label: 'Outer port in auto', unit: 'cells' }, { key: 'auto_cells_inner_epa', label: 'Inner port in auto', unit: 'cells' }, { key: 'auto_cells_bottom_epa', label: 'Bottom port in auto', unit: 'cells' },
    { key: 'teleop_cells_outer_epa', label: 'Outer port in teleop', unit: 'cells' }, { key: 'teleop_cells_inner_epa', label: 'Inner port in teleop', unit: 'cells' }, { key: 'teleop_cells_bottom_epa', label: 'Bottom port in teleop', unit: 'cells' },
    { key: 'control_panel_points_epa', label: 'Control panel', unit: 'points' }, { key: 'generator_points_epa', label: 'Hanging, parking and level', unit: 'points' },
  ],
  pits: [
    { by: 'FRC 6328 Mechanical Advantage', file: 'pit_6328_ctnct.csv', robot: (r) => ({
      drivetrain: r.drivetrain, westCoast: r.west_coast_drive, wheels: r.wheel_count, speed: r.top_speed_ft_s, weight: r.weight_lb, height: r.height_in,
      reach: r.climb_reach_in >= 45 ? r.climb_reach_in : null, // the bar is far above 27 in, the one lower answer
      autoHigh: r.can_auto_high, autoLow: r.can_auto_bottom, teleHigh: r.can_tele_high, teleLow: r.can_tele_bottom, rotation: r.can_rotation_control, position: r.can_position_control,
      wall: r.shoots_from_wall, near: r.shoots_from_near_side, far: r.shoots_from_far_side, lifts: r.can_lift_others,
    }) },
  ],
  observed: (g) => {
    const share = (f) => g.filter(f).length / g.length, sum = (f) => g.reduce((a, r) => a + f(r), 0), shots = sum((r) => r.shots), cells = sum((r) => r.high + r.low)
    const placed = g.filter((r) => r.places.length), often = ['against the wall', 'half with the port', 'half with the drivers'].map((p) => ({ p, n: placed.filter((r) => r.places.includes(p)).length })).sort((a, b) => b.n - a.n)
    const watched = g.filter((r) => r.defense !== null)
    return {
      seenPort: cells < 5 ? null : sum((r) => r.high) >= cells / 2 ? 'high ports' : 'bottom port', seenPlace: placed.length < 3 || often[0].n === often[1].n ? null : often[0].p,
      seenAuto: share((r) => r.n.autoCells >= 3) >= 0.5 ? 1 : 0, seenTeleop: share((r) => r.n.teleCells >= 5) >= 0.5 ? 1 : 0, accuracy: shots < 15 ? null : Math.round(100 * cells / shots),
      seenFloor: share((r) => r.floor) >= 0.5 ? 1 : 0, seenHang: share((r) => r.end === 'hang') >= 0.5 ? 1 : 0, seenDefense: watched.length < 3 ? null : watched.filter((r) => r.defense).length >= watched.length / 3 ? 1 : 0,
    }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'westCoast', label: 'Calls its drive a West Coast drive', group: 'Drive', type: 'yes' }, { key: 'wheels', label: 'Number of wheels', group: 'Drive', type: 'choice' }, { key: 'speed', label: 'Top speed', unit: 'ft/s', group: 'Drive', type: 'number' }, { key: 'seenDefense', label: 'Seen defending in a third of its matches or more', group: 'Drive', type: 'yes' },
    { key: 'weight', label: 'Weight without bumpers and battery', unit: 'lb', group: 'Size', type: 'number' }, { key: 'height', label: 'Height before it extends', unit: 'in', group: 'Size', type: 'number' },
    { key: 'seenFloor', label: 'Seen picking up from the floor in most matches', group: 'Intake', type: 'yes' },
    { key: 'autoHigh', label: 'Says it scores in the high ports in auto', group: 'Scoring', type: 'yes' }, { key: 'autoLow', label: 'Says it scores in the bottom port in auto', group: 'Scoring', type: 'yes' }, { key: 'teleHigh', label: 'Says it scores in the high ports in teleop', group: 'Scoring', type: 'yes' }, { key: 'teleLow', label: 'Says it scores in the bottom port in teleop', group: 'Scoring', type: 'yes' },
    { key: 'wall', label: 'Says it shoots against the wall', group: 'Scoring', type: 'yes' }, { key: 'near', label: 'Says it shoots from the half with the port', group: 'Scoring', type: 'yes' }, { key: 'far', label: 'Says it shoots from the half with its own drivers', group: 'Scoring', type: 'yes' },
    { key: 'rotation', label: 'Says it can spin the control panel', group: 'Scoring', type: 'yes' }, { key: 'position', label: 'Says it can stop the control panel on a colour', group: 'Scoring', type: 'yes' },
    { key: 'seenPort', label: 'Port it was seen using most', group: 'Scoring', type: 'choice' }, { key: 'seenPlace', label: 'Place it was seen shooting from most', group: 'Scoring', type: 'choice' }, { key: 'accuracy', label: 'Shots that scored', unit: '%', group: 'Scoring', type: 'number' },
    { key: 'seenAuto', label: 'Seen scoring 3 or more cells in auto in half of its matches', group: 'Scoring', type: 'yes' }, { key: 'seenTeleop', label: 'Seen scoring 5 or more cells in teleop in half of its matches', group: 'Scoring', type: 'yes' },
    { key: 'reach', label: 'Highest reach while climbing', unit: 'in', group: 'Climb', type: 'number' }, { key: 'lifts', label: 'Says it can lift a partner', group: 'Climb', type: 'yes' }, { key: 'seenHang', label: 'Seen hanging in half of its matches or more', group: 'Climb', type: 'yes' },
  ],
}
