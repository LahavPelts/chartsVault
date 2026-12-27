// 2025 Reefscape: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const sum = (...v) => (v.some((x) => x === null || x === undefined) ? null : v.reduce((a, b) => a + b, 0))
// L2 and L3 were one button for some teams. The official results of those events have about two L3 for every L2, so one piece is worth the average of that
const AUTO = { l1: 3, l2: 4, l3: 6, l23: 16 / 3, l4: 7 }, TELE = { l1: 2, l2: 3, l3: 4, l23: 11 / 3, l4: 5 }
const END = { parked: 2, shallow: 6, deep: 12, failed_shallow: 2, failed_deep: 2 } // a robot that fails to climb usually still stands in the barge zone
const yes = (v) => v === 1, flag = (v) => (v === null ? null : yes(v))
const worth = (c, points) => sum(...Object.keys(points).map((k) => (k in c ? c[k] === null ? null : c[k] * points[k] : 0)), c.processor === null ? null : 6 * c.processor, c.net === null ? null : 4 * c.net)
const middle = (c) => ('l23' in c ? c.l23 : sum(c.l2, c.l3))
// a and t: what the robot scored in auto and teleop
const sheet = (r, a, t, endgame, more) => ({
  event: r.event, match: r.match, team: r.team, alliance: r.alliance,
  auto: r.auto_leave === null ? null : sum(worth(a, AUTO), 3 * (r.official_leave ?? r.auto_leave)), teleop: worth(t, TELE), endgame,
  n: { autoCoral: r.auto_coral, autoL23: middle(a), teleCoral: r.tele_coral, l1: sum(a.l1, t.l1), l23: sum(middle(a), middle(t)), l4: sum(a.l4, t.l4), processor: sum(a.processor, t.processor), net: sum(a.net, t.net), missed: null, left: r.auto_leave, barge: null, ...more.n },
  ...more.facts,
})
const wildstang = (r) => {
  const part = (p) => ({ l1: r[`${p}_coral_l1`], l23: r[`${p}_coral_l2l3`], l4: r[`${p}_coral_l4`], processor: r[`${p}_algae_processor`], net: r[`${p}_algae_net`] })
  // the form had no button for parking, so the endgame and leaving come from the referees
  return sheet(r, part('auto'), part('tele'), END[r.official_endgame] ?? 0, { n: { missed: sum(r.auto_coral_missed, r.tele_coral_missed) }, facts: {
    scout: r.scouter, unsure: yes(r.scout_unsure), trouble: [yes(r.broke_electrical) && 'electrical problem', yes(r.broke_mechanical) && 'mechanical problem'].filter(Boolean),
  } })
}
const cyberknights = (r) => {
  const part = (p) => ({ l1: r[`${p}_coral_l1`], l2: r[`${p}_coral_l2`], l3: r[`${p}_coral_l3`], l4: r[`${p}_coral_l4`], processor: r[`${p}_algae_processor`], net: r[`${p}_algae_net`] })
  const endgame = r.endgame === null ? null : END[r.endgame] ?? 0
  return sheet(r, part('auto'), part('tele'), endgame, { n: { barge: endgame, missed: sum(r.auto_coral_missed_l1, r.auto_coral_missed_l2, r.auto_coral_missed_l3, r.auto_coral_missed_l4, r.tele_coral_missed) }, facts: {
    noShow: flag(r.no_show), defense: flag(r.played_defense), climbStart: r.climb_start_seconds_left,
    trouble: r.broke_down === null ? null : [yes(r.broke_down) && 'stopped working', yes(r.subsystem_broke) && 'a part broke'].filter(Boolean),
  } })
}
// a stuck piece, a failed auto and the auto stop button are not in this list: the robot could still play
const ISSUES = { broke: 'broke down', broke_major: 'broke down', broke_minor: 'a small part broke', brownout_or_connection: 'lost power or connection', fell_over: 'tipped over', emergency_stop: 'emergency stop' }
const spartronics = (r) => {
  const full = r.form === 'full', joined = r.event === '2025wasam', c = (v) => v ?? 0 // an empty count on these sheets means zero
  // Sammamish wrote one number of algae and one goal. Without a match between the two we do not know where the algae went
  const algae = (p) => {
    if (!joined) return { processor: c(r[`${p}_algae_processor`]), net: c(r[`${p}_algae_net`]) }
    const all = c(r.auto_algae_scored) + c(r.tele_algae_scored), goal = r.algae_goals ?? 'none', here = c(r[`${p}_algae_scored`])
    return (goal === 'none') !== (all === 0) ? { processor: null, net: null } : { processor: goal === 'processor' ? here : 0, net: goal === 'net' ? here : 0 }
  }
  const part = (p) => ({ l1: c(r[`${p}_coral_l1`]), ...(joined ? { l23: c(r[`${p}_coral_l2l3`]) } : { l2: c(r[`${p}_coral_l2`]), l3: c(r[`${p}_coral_l3`]) }), l4: c(r[`${p}_coral_l4`]), ...algae(p) })
  const issues = (r.issues ?? '').split('|')
  return sheet(r, part('auto'), part('tele'), r.climb === null ? null : END[r.climb] ?? 0, { n: { missed: r.event === '2025pncmp' ? c(r.auto_coral_missed) + c(r.tele_coral_missed) : null }, facts: {
    noShow: full ? issues.includes('no_show') || r.on_field === 0 : null, defense: r.defense === null ? null : r.defense !== 'none',
    trouble: full ? [...new Set(issues.map((i) => ISSUES[i]).filter(Boolean))] : null,
  } })
}
const between = (v, low, high) => (v !== null && v >= low && v <= high ? v : null)
// the weight limit was 115 lb without bumpers and battery: more than that includes something else, and 58 or 60 lb is a mistake
const weight = (v) => between(v, 70, 115)
const real = (v) => (v === 'other' || v === 'kop' ? null : v) // the first choices on the WildStang form: they can mean "not asked"
const has = (v, word) => (v === null ? null : v.includes(word) ? 1 : 0)
const either = (a, b) => (a === null && b === null ? null : a || b ? 1 : 0)

export default {
  year: 2025,
  scouting: [
    { id: 'wildstang', by: 'FRC 111 WildStang', file: 'scouting_wildstang.csv', sheet: wildstang },
    { id: 'cyberknights', by: 'FRC 195 CyberKnights', file: 'scouting_195.csv', sheet: cyberknights },
    { id: 'spartronics', by: 'FRC 4915 Spartronics, with 2412 and 4512', file: 'scouting_spartronics.csv', sheet: spartronics },
  ],
  notes: [
    'Human players throw algae into the net too. The official net number counts those, scouts do not, so the net is not compared with the official result.',
    'Spartronics did not write down parking. A robot that parked has 2 points more than shown at Sammamish, Auburn and the Pacific Northwest Championship.',
    'About a third of the robots’ matches at the Pacific Northwest Championship have only coral and algae counts. They have no total, because nobody wrote down leaving and climbing.',
    'WildStang, and Spartronics at Sammamish, counted L2 and L3 together. One piece there is worth 3.7 points in teleop and 5.3 in auto, the average of the two levels.',
    'For WildStang, the points for leaving and for the endgame come from the referees, because the scouts could not write down parking.',
    'For FRC 195, a failed climb counts as parking (2 points), because such a robot usually still stands in the barge zone.',
    'WildStang did not write down defense, and Spartronics did not at Sammamish.',
    'A stuck game piece, a failed auto and the auto stop button do not count as a breakdown.',
    'Robot facts from pit sheets are what teams said about themselves. Nobody asked for the kind of elevator, arm or climber.',
  ],
  // the numbers on a sheet: `most` is the most one robot can really do in a match, `main` is the number used to compare scouts
  fields: [
    { key: 'autoCoral', label: 'Auto coral', most: 5 },
    { key: 'autoL23', label: 'Auto coral on L2 and L3', most: 5 },
    { key: 'teleCoral', label: 'Teleop coral', most: 25, main: true },
    { key: 'l1', label: 'Coral on L1', most: 22 }, // one robot really put about 20 in the trough, the official results agree
    { key: 'l23', label: 'Coral on L2 and L3', most: 18 },
    { key: 'l4', label: 'Coral on L4', most: 12 }, // there are only 12 branches
    { key: 'processor', label: 'Algae in the processor', most: 10 },
    { key: 'net', label: 'Algae in the net', most: 10 },
    { key: 'missed', label: 'Missed coral', most: 12 },
  ],
  // the same numbers in the official results of an alliance (matches.csv)
  checks: [
    { key: 'teleCoral', label: 'Teleop coral', official: (m) => m.teleop_coral },
    { key: 'autoCoral', label: 'Auto coral', official: (m) => m.auto_coral },
    { key: 'l1', label: 'Coral on L1', official: (m) => m.coral_l1 },
    { key: 'l23', label: 'Coral on L2 and L3', official: (m) => sum(m.coral_l2, m.coral_l3) },
    { key: 'l4', label: 'Coral on L4', official: (m) => m.coral_l4 },
    { key: 'processor', label: 'Algae in the processor', official: (m) => m.processor_algae },
    { key: 'left', label: 'Robots that left the line', official: (m) => (m.auto_leave_points === null ? null : m.auto_leave_points / 3) },
    { key: 'barge', label: 'Endgame points', official: (m) => m.barge_points, step: 4 },
  ],
  // what a rating is made of (teams.csv), for the question why a robot is good
  parts: [
    { key: 'auto_leave_points_epa', label: 'Leaving the line in auto', unit: 'points' }, { key: 'auto_coral_points_epa', label: 'Auto coral', unit: 'points' },
    { key: 'teleop_coral_points_epa', label: 'Teleop coral', unit: 'points' }, { key: 'barge_points_epa', label: 'Parking and climbing', unit: 'points' },
    { key: 'coral_l4_epa', label: 'Coral on L4', unit: 'pieces' }, { key: 'coral_l3_epa', label: 'Coral on L3', unit: 'pieces' }, { key: 'coral_l2_epa', label: 'Coral on L2', unit: 'pieces' }, { key: 'coral_l1_epa', label: 'Coral on L1', unit: 'pieces' },
    { key: 'processor_algae_epa', label: 'Algae in the processor', unit: 'pieces' }, { key: 'net_algae_epa', label: 'Algae in the net, human player too', unit: 'pieces' },
  ],
  pits: [
    { by: 'FRC 111 WildStang', file: 'pit_wildstang.csv', robot: (r) => ({
      drivetrain: real(r.drivetrain), motors: real(r.drive_motor), wheels: real(r.wheel_type), weight: weight(r.weight_lb),
      coralStation: r.coral_from_station, coralFloor: r.coral_from_floor, algaeReef: r.algae_from_reef, algaeFloor: r.algae_from_floor,
      l1: r.scores_l1, l2: r.scores_l2, l3: r.scores_l3, l4: r.scores_l4, processor: r.scores_processor, net: r.scores_net,
      autoPlaces: sum(r.auto_start_barge, r.auto_start_center, r.auto_start_processor), climb: yes(r.climbs_deep) ? 'deep' : yes(r.climbs_shallow) ? 'shallow' : 'no climb',
    }) },
    { by: 'FRC 4915 Spartronics', file: 'pit_spartronics.csv', robot: (r) => ({
      drivetrain: r.drivetrain, weight: weight(r.weight_lb), practice: r.drive_practice_hours, coralStation: r.coral_from_station, coralFloor: r.coral_from_floor, algaeOff: either(r.removes_algae_l2, r.removes_algae_l3),
      l1: r.scores_l1, l2: r.scores_l2, l3: r.scores_l3, l4: r.scores_l4, processor: r.scores_processor, net: r.scores_net, climb: r.climb, // empty can mean "not asked"
    }) },
    { by: 'FRC 1676 Pascack PI-oneers', file: 'pit_1676.csv', robot: (r) => {
      if (!r.answers_given || r.suspect) return {}
      // under 30 in is almost surely a frame without bumpers
      const size = [r.width_with_bumpers_in, r.length_with_bumpers_in].every((v) => between(v, 30, 45) !== null), levels = r.coral_levels === 'other_combination' ? null : r.coral_levels, l4 = [r.auto_cage_side_l4, r.auto_processor_side_l4, r.auto_far_center_l4, r.auto_close_center_l4].filter((v) => v !== null)
      return {
        drivetrain: r.drivetrain?.replace(/^(cots|custom)_/, ''), module: { cots_swerve: 'bought', custom_swerve: 'own design' }[r.drivetrain], weight: weight(r.weight_lb), bumpers: between(r.bumper_weight_lb, 8, 25), widthBumpers: size ? r.width_with_bumpers_in : null, lengthBumpers: size ? r.length_with_bumpers_in : null,
        coralStation: has(r.coral_intake, 'station'), coralFloor: has(r.coral_intake, 'floor'), algaeReef: has(r.algae_intake, 'reef'), algaeFloor: r.algae_intake === 'reef_and_lollipops' ? null : has(r.algae_intake, 'floor'),
        l1: has(levels, 'l1'), l2: has(levels, 'l2'), l3: has(levels, 'l3'), l4: has(levels, 'l4'), processor: has(r.algae_scoring, 'processor'), net: has(r.algae_scoring, 'net'),
        autoL4: l4.length ? Math.max(...l4) : null, climb: r.endgame === null ? null : r.endgame === 'deep_cage' ? 'deep' : 'no climb',
      }
    } },
  ],
  // what scouts saw a robot do, from its observations: works for robots without a pit sheet too
  observed: (g) => {
    const share = (f, rows = g) => (rows.length ? rows.filter(f).length / rows.length : null), most = (s, at = 0.5) => (s === null ? null : s >= at ? 1 : 0)
    const have = (k) => g.filter((r) => r[k] !== null && r[k] !== undefined), count = (k) => g.filter((r) => r.n[k] !== null)
    const tries = count('missed'), made = tries.reduce((a, r) => a + r.n.autoCoral + r.n.teleCoral, 0), missed = tries.reduce((a, r) => a + r.n.missed, 0), starts = have('climbStart').map((r) => r.climbStart).sort((a, b) => a - b)
    return {
      seenL4: most(share((r) => r.n.l4 >= 3)), seenAuto: most(share((r) => r.n.autoCoral >= 2)),
      seenProcessor: most(share((r) => r.n.processor >= 2, count('processor'))), seenNet: most(share((r) => r.n.net >= 2, count('net'))),
      seenClimb: most(share((r) => r.endgame >= 9, have('endgame'))), // 9: at least half of the sheets say a deep climb
      seenDefense: most(share((r) => r.defense, have('defense')), 0.3),
      accuracy: made + missed >= 10 ? Math.round(100 * made / (made + missed)) : null, climbStart: starts.length > 1 ? starts[Math.floor(starts.length / 2)] : null,
    }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'module', label: 'Swerve modules', group: 'Drive', type: 'choice' }, { key: 'motors', label: 'Drive motors', group: 'Drive', type: 'choice' }, { key: 'wheels', label: 'Wheels', group: 'Drive', type: 'choice' }, { key: 'practice', label: 'Driving practice', unit: 'hours', group: 'Drive', type: 'number' },
    { key: 'weight', label: 'Weight without bumpers (the team’s answer)', unit: 'lb', group: 'Size', type: 'number' }, { key: 'bumpers', label: 'Weight of the bumpers', unit: 'lb', group: 'Size', type: 'number' }, { key: 'widthBumpers', label: 'Width with bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'lengthBumpers', label: 'Length with bumpers', unit: 'in', group: 'Size', type: 'number' },
    { key: 'coralStation', label: 'Takes coral from the station', group: 'Intake', type: 'yes' }, { key: 'coralFloor', label: 'Takes coral from the floor', group: 'Intake', type: 'yes' }, { key: 'algaeReef', label: 'Picks up algae from the reef', group: 'Intake', type: 'yes' }, { key: 'algaeOff', label: 'Can take algae off the reef', group: 'Intake', type: 'yes' }, { key: 'algaeFloor', label: 'Picks up algae from the floor', group: 'Intake', type: 'yes' },
    { key: 'l1', label: 'Says it scores on L1', group: 'Scoring', type: 'yes' }, { key: 'l2', label: 'Says it scores on L2', group: 'Scoring', type: 'yes' }, { key: 'l3', label: 'Says it scores on L3', group: 'Scoring', type: 'yes' }, { key: 'l4', label: 'Says it scores on L4', group: 'Scoring', type: 'yes' },
    { key: 'processor', label: 'Says it scores in the processor', group: 'Scoring', type: 'yes' }, { key: 'net', label: 'Says it scores in the net', group: 'Scoring', type: 'yes' },
    { key: 'autoPlaces', label: 'Starting places it has an auto for', group: 'Scoring', type: 'choice' }, { key: 'autoL4', label: 'Most L4 coral in auto, says the team', unit: 'pieces', group: 'Scoring', type: 'number' },
    { key: 'seenL4', label: 'Seen scoring 3 or more on L4 in most matches', group: 'Scoring', type: 'yes' }, { key: 'seenAuto', label: 'Seen scoring 2 or more coral in auto in most matches', group: 'Scoring', type: 'yes' },
    { key: 'seenProcessor', label: 'Seen scoring 2 or more in the processor in most matches', group: 'Scoring', type: 'yes' }, { key: 'seenNet', label: 'Seen scoring 2 or more in the net in most matches', group: 'Scoring', type: 'yes' }, { key: 'accuracy', label: 'Coral that scored, not missed', unit: '%', group: 'Scoring', type: 'number' }, { key: 'seenDefense', label: 'Seen defending in 3 of 10 matches or more', group: 'Scoring', type: 'yes' },
    { key: 'climb', label: 'Climb it says it can do', group: 'Climb', type: 'choice' }, { key: 'seenClimb', label: 'Seen climbing the deep cage in most matches', group: 'Climb', type: 'yes' }, { key: 'climbStart', label: 'Goes to climb with this much time left', unit: 's', group: 'Climb', type: 'number' },
  ],
}
