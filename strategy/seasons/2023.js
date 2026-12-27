// 2023 Charged Up: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const sum = (...v) => (v.some((x) => x === null || x === undefined) ? null : v.reduce((a, b) => a + b, 0))
const AUTO = { docked: 8, engaged: 12 }, END = { parked: 2, docked: 6, engaged: 10 }
const yes = (v) => v === 1
const sheet = (r, pieces, more) => ({
  event: r.event, match: r.match, team: r.team, alliance: r.alliance,
  auto: pieces.auto === null || r.mobility === null || r.auto_charge === null ? null : pieces.auto + 3 * r.mobility + (AUTO[r.auto_charge] ?? 0), teleop: pieces.tele, endgame: r.endgame === null ? null : END[r.endgame] ?? 0,
  n: { autoPieces: r.auto_pieces, telePieces: r.tele_pieces, top: pieces.top, charge: r.endgame === null ? null : END[r.endgame] ?? 0 }, end: r.endgame, ...more,
})
const words = (v) => (v ?? '').split('|').filter(Boolean)
// a blank charge station answer (Archimedes) and parking at the Midwest Regional, where the form had no button for it, come from the referees
const wildstang = (r) => ({ ...r, auto_charge: r.auto_charge ?? r.official_auto_charge, endgame: r.event === '2023ilch' && r.official_endgame === 'parked' && !(END[r.endgame] > 0) ? 'parked' : r.endgame })
const cm = (v) => (v === null ? null : Math.round(v / 2.54 * 10) / 10)

export default {
  year: 2023,
  scouting: [
    { id: 'wildstang', by: 'FRC 111 WildStang', file: 'scouting_wildstang.csv',
      sheet: (r) => sheet(wildstang(r), { auto: r.auto_piece_points, tele: r.tele_piece_points, top: sum(r.auto_high_cones, r.auto_high_cubes, r.tele_high_cones, r.tele_high_cubes) }, {
        scout: r.scouter, unsure: yes(r.scout_unsure), trouble: [yes(r.broke_down) && 'broke down', yes(r.lost_comms) && 'lost comms', yes(r.tipped) && 'tipped over'].filter(Boolean),
        // it counts as defending from about a quarter of the match
        defense: r.defense_seconds === null && r.defense_percent === null ? null : (r.defense_seconds ?? 0) >= 30 || (r.defense_percent ?? 0) >= 20,
      }) },
    { id: 'phoenix', by: 'FRC 5654 Phoenix', file: 'scouting_phoenix5654.csv',
      sheet: (r) => sheet(r, { auto: r.auto_piece_points, tele: r.tele_piece_points, top: sum(r.auto_high_cones, r.auto_high_cubes, r.tele_high_cones, r.tele_high_cubes) }, {
        noShow: r.role === null ? null : words(r.role).includes('no_show'), trouble: r.role === null ? null : [words(r.role).includes('not_working') && 'did not work', (words(r.role).includes('tipped') || r.endgame === 'tipped') && 'tipped over'].filter(Boolean),
        defense: r.defense_rating === null ? null : r.defense_rating !== 'did_not_defend',
      }) },
    { id: 'purple', by: 'FRC 3176 Purple Precision', file: 'scouting_3176.csv',
      sheet: (r) => sheet(r, { auto: sum(3 * (r.auto_low_cones + r.auto_low_cubes), 4 * (r.auto_mid_cones + r.auto_mid_cubes), 6 * (r.auto_high_cones + r.auto_high_cubes)), tele: sum(2 * (r.tele_low_cones + r.tele_low_cubes), 3 * (r.tele_mid_cones + r.tele_mid_cubes), 5 * (r.tele_high_cones + r.tele_high_cubes)), top: sum(r.auto_high_cones, r.auto_high_cubes, r.tele_high_cones, r.tele_high_cubes) }, {
        scout: r.scouter, trouble: r.died === null ? null : yes(r.died) ? ['stopped working'] : [], defense: r.defense_rating === null ? null : r.defense_rating !== 'none',
      }) },
    { id: 'spam', by: 'FRC 180 S.P.A.M.', file: 'scouting_spam180.csv',
      sheet: (r) => sheet(r, { auto: r.auto_piece_points, tele: r.tele_piece_points, top: sum(r.auto_high, r.tele_high) }, { defense: r.defense_manoeuvres === null ? null : r.defense_manoeuvres > 0 }) },
  ],
  notes: [
    'Links (5 points for three pieces in a row) belong to the whole alliance, so they are not in a robot’s points.',
    'At the Midwest Regional the WildStang form had no button for parking, so parking there comes from the referees. In the Archimedes Division the referees fill 45 empty answers about the charge station in auto.',
  ],
  // the numbers on a sheet: `most` is the most one robot can really do in a match, `main` is the number used to compare scouts
  fields: [
    { key: 'autoPieces', label: 'Auto pieces', most: 5 },
    { key: 'telePieces', label: 'Teleop pieces', most: 15, main: true },
    { key: 'top', label: 'Top-row pieces', most: 9 }, // the top row has 9 places
  ],
  // the same numbers in the official results of an alliance (matches.csv)
  checks: [
    { key: 'telePieces', label: 'Teleop pieces', official: (m) => m.teleop_pieces },
    { key: 'autoPieces', label: 'Auto pieces', official: (m) => m.auto_pieces },
    { key: 'top', label: 'Top-row pieces', official: (m) => m.top_pieces },
    { key: 'charge', label: 'Endgame points', official: (m) => m.endgame_charge_points, step: 4 },
  ],
  // what a rating is made of (teams.csv), for the question why a robot is good
  parts: [
    { key: 'auto_grid_points_epa', label: 'Auto pieces', unit: 'points' }, { key: 'auto_charge_points_epa', label: 'Auto charge station and leaving', unit: 'points' },
    { key: 'teleop_grid_points_epa', label: 'Teleop pieces', unit: 'points' }, { key: 'links_epa', label: 'Links', unit: 'links' }, { key: 'endgame_charge_points_epa', label: 'Endgame', unit: 'points' },
    { key: 'top_pieces_epa', label: 'Top row', unit: 'pieces' }, { key: 'middle_pieces_epa', label: 'Middle row', unit: 'pieces' }, { key: 'bottom_pieces_epa', label: 'Bottom row', unit: 'pieces' },
    { key: 'cones_epa', label: 'Cones', unit: 'pieces' }, { key: 'cubes_epa', label: 'Cubes', unit: 'pieces' },
  ],
  pits: [
    { by: 'FRC 111 WildStang', file: 'pit_wildstang.csv', robot: (r) => {
      // the frame rule allows 60 in for two sides together, so bigger answers include the bumpers or are mistakes
      const size = [r.longest_side_in, r.shortest_side_in].filter((v) => v >= 15 && r.longest_side_in + r.shortest_side_in <= 60)
      return { drivetrain: r.drivetrain, motors: r.drive_motor_type, motorCount: r.drive_motor_count, module: r.swerve_type, weight: r.weight_lb >= 40 && r.weight_lb <= 130 ? r.weight_lb : null, length: size.length === 2 ? Math.max(...size) : null, width: size.length === 2 ? Math.min(...size) : null,
        coneIntake: r.preferred_cone_pickup, cubeIntake: r.preferred_cube_pickup, tippedCones: r.handles_tipped_cones, coneHigh: r.scores_cone_high, cubeHigh: r.scores_cube_high }
    } },
    { by: 'FRC 5654 Phoenix', file: 'pit_phoenix5654.csv', robot: (r) => ({ drivetrain: r.drivetrain, widthBumpers: cm(r.width_with_bumpers_cm), tippedCones: r.picks_up_tipped_cone, coneHigh: r.scores_cone_high, cubeHigh: r.scores_cube_high }) },
  ],
  // what scouts saw a robot do, from its observations: works for robots without a pit sheet too
  observed: (g) => {
    const most = (k, low) => { const v = g.map((r) => r.n[k]).filter((x) => x !== null); return v.length ? (v.filter((x) => x >= low).length / v.length >= 0.5 ? 1 : 0) : null }
    return { seenTop: most('top', 1), seenAutoPieces: most('autoPieces', 2) }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'motors', label: 'Drive motors', group: 'Drive', type: 'choice' }, { key: 'motorCount', label: 'Number of drive motors', group: 'Drive', type: 'choice' }, { key: 'module', label: 'Swerve module', group: 'Drive', type: 'choice' },
    { key: 'weight', label: 'Weight without bumpers and battery', unit: 'lb', group: 'Size', type: 'number' }, { key: 'length', label: 'Longer side without bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'width', label: 'Shorter side without bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'widthBumpers', label: 'Width with bumpers', unit: 'in', group: 'Size', type: 'number' },
    { key: 'coneIntake', label: 'Favourite cone pickup', group: 'Intake', type: 'choice' }, { key: 'cubeIntake', label: 'Favourite cube pickup', group: 'Intake', type: 'choice' }, { key: 'tippedCones', label: 'Picks up tipped cones', group: 'Intake', type: 'yes' },
    { key: 'coneHigh', label: 'Says it scores cones on top', group: 'Scoring', type: 'yes' }, { key: 'cubeHigh', label: 'Says it scores cubes on top', group: 'Scoring', type: 'yes' },
    { key: 'seenTop', label: 'Seen scoring on top in most matches', group: 'Scoring', type: 'yes' }, { key: 'seenAutoPieces', label: 'Seen scoring 2 or more pieces in auto in most matches', group: 'Scoring', type: 'yes' },
  ],
}
