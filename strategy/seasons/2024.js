// 2024 Crescendo: what the columns of this season mean for the Strategy page. See docs/STRATEGY.md.
const yes = (v) => v === 1
const num = (v) => typeof v === 'number'
const yn = (v) => (v === null ? null : v ? 1 : 0)
const words = (v) => v?.replace(/_/g, ' ') ?? null
const most = (...v) => (v.some(num) ? Math.max(...v.filter(num)) : null)
// Nobody noted which speaker notes were amplified, so every teleop speaker note counts as a plain one (2 points).
const sheet = (r, q, more) => ({
  event: r.event, match: r.match, team: r.team, alliance: r.alliance, scout: r.scouter,
  auto: 5 * q.autoSpeaker + 2 * q.autoAmp + 2 * q.leave, teleop: 2 * q.speaker + q.amp, endgame: q.stage + 5 * q.trap,
  n: { autoSpeaker: q.autoSpeaker, autoPoints: q.leaveSeen ? 5 * q.autoSpeaker + 2 * q.autoAmp + 2 * q.leave : null, speaker: q.speaker, amp: q.amp, passes: r.passes, trap: q.trap, endgame: q.stage + 5 * q.trap + (q.harmony ?? 0) },
  climbed: yes(r.climbed) || r.endgame === 'climbed', ...more,
})
// The official files have no note counts for the scouted events, but auto points give them away: a speaker note is 5 points,
// leaving and amp notes are 2 each, so the last digit tells how many twos there are. Right in all 532 rows where the notes are known.
const autoSpeaker = (m) => (num(m.auto) ? (m.auto - 2 * [0, 3, 1, 4, 2][m.auto % 5]) / 5 : null)
// Of the robots that shot at least twice in auto, 96% left the starting zone. That fills the gap where nobody wrote it down.
const left = (r) => r.official_leave ?? (r.auto_speaker_made + r.auto_speaker_missed + r.auto_amp_made + r.auto_amp_missed >= 2 ? 1 : r.auto_leave ?? 0)
// A bare frame could be 120 inches around, so length + width is at most 60. Bumpers add about 6 or 7 to each side.
const size = (a, b, bumpers) => {
  if (!num(a) || !num(b) || Math.min(a, b) < 20 || a + b > 78 || (bumpers && a + b <= 60)) return {} // with bumpers and still 60 or less: probably the bare frame
  const long = Math.max(a, b), short = Math.min(a, b)
  return bumpers || a + b > 60 ? { lengthBumpers: long, widthBumpers: short } : { length: long, width: short }
}
const weight = (v) => (v >= 50 && v <= 126 ? v : null) // the limit was 125 lb
// nothing ticked at all, not even an intake or the speaker: nobody asked
const asked = (r) => [r.scores_speaker, r.scores_amp, r.scores_trap, r.intake_floor, r.intake_source].some(yes)
// no points, no ratings, not disabled: an empty form, so this is not a robot with 0 points
const blank = (r) => ![r.auto_speaker, r.auto_amp, r.auto_leave, r.tele_speaker, r.tele_amp, r.trap, r.passes, r.parked, r.climbed, r.disabled].some(Boolean) && r.driver_rating === null && r.defense_time === null
const intake = (floor, source) => (floor && source ? 'floor and source' : floor ? 'floor' : source ? 'source' : null)

export default {
  year: 2024,
  scouting: [
    { id: 'wildstang', by: 'FRC 111 WildStang', file: 'scouting_wildstang.csv',
      // a failed climb still earned the park point in 66 of 71 cases
      sheet: (r) => sheet(r, { autoSpeaker: r.auto_speaker_made, autoAmp: r.auto_amp_made, leave: left(r), leaveSeen: false, speaker: r.tele_speaker_made, amp: r.tele_amp_made, trap: r.trap_made, stage: { climbed: 3, parked: 1, failed_climb: 1 }[r.endgame] ?? 0 }, {
        unsure: [r.scout_unsure, r.auto_unsure, r.tele_unsure, r.endgame_unsure, r.set_aside_by_team].some(yes), trouble: yes(r.broke_down) ? ['broke down'] : [],
        defense: r.role === null ? null : ['source_defender', 'blocker'].includes(r.role), far: r.tele_field_made, missed: r.tele_speaker_missed,
      }) },
    { id: 'falcons', by: 'FRC 4099 The Falcons', file: 'scouting_4099.csv',
      sheet: (r) => (blank(r) ? { event: r.event, match: r.match, team: r.team, alliance: r.alliance, scout: r.scouter } : sheet(r, { autoSpeaker: r.auto_speaker, autoAmp: r.auto_amp, leave: r.auto_leave, leaveSeen: true, speaker: r.tele_speaker, amp: r.tele_amp, trap: r.trap, stage: yes(r.climbed) ? 3 : yes(r.parked) ? 1 : 0, harmony: r.harmonized }, {
        trouble: yes(r.disabled) ? ['stopped or was disabled'] : [],
        defense: r.defense_time_0to4 === null ? null : r.defense_time_0to4 >= 2, // "sometimes" or more
      })) },
  ],
  notes: [
    'Nobody wrote down which speaker notes were amplified. Every teleop speaker note counts 2 points here, but an amplified one was worth 5, so real teleop scores are clearly higher.',
    'Teleop notes cannot be checked: the official files of the scouted events only have teleop points, and those depend on amplified notes. Auto speaker notes are worked out from the official auto points.',
    'Two robots on one chain (harmony) and high notes on a microphone (spotlight) are shared bonuses, so they are not in a robot’s points. The official endgame points include them.',
    'WildStang’s sheets say little about leaving the starting zone. We use the official result where the file has it. Otherwise a robot that shot at least twice in auto counts as having left, so some robots miss 2 auto points.',
    'On 18 sheets of The Falcons nothing is filled in, not even a rating: the robot was probably missing. They do not count as matches with 0 points.',
    'Passed notes earn no points for the passing robot. Look at passes too before you call a robot weak.',
    'The scouted events have no predicted scores in 2024, so we cannot say how much a defender really slowed its opponents down. We only know how often it defended.',
    'There is no EPA for 2024. The rating is OPR, which splits the points of an alliance and is less exact with few matches.',
    'Most pit answers are the teams’ own claims. From the shared table of FRC 1676 only rows with at least 10 of 20 answers are used.',
  ],
  // the numbers on a sheet: auto speaker notes are the main one because only they can be compared with the official result
  fields: [
    { key: 'autoSpeaker', label: 'Auto speaker notes', most: 6, main: true },
    { key: 'speaker', label: 'Teleop speaker notes', most: 16 },
    { key: 'amp', label: 'Teleop amp notes', most: 12 },
    { key: 'passes', label: 'Passed notes', most: 30, step: 3 },
    { key: 'trap', label: 'Trap notes', most: 3 },
  ],
  checks: [
    { key: 'autoSpeaker', label: 'Auto speaker notes', official: autoSpeaker },
    { key: 'autoPoints', label: 'Auto points', official: (m) => m.auto, step: 5 },
    { key: 'endgame', label: 'Endgame points', official: (m) => m.endgame, step: 3 },
  ],
  parts: [
    { key: 'auto_opr', label: 'Auto', unit: 'points' }, { key: 'teleop_opr', label: 'Teleop notes', unit: 'points' }, { key: 'endgame_opr', label: 'Endgame (climb, trap, park)', unit: 'points' },
  ],
  pits: [
    { by: 'FRC 111 WildStang', file: 'pit_wildstang.csv', robot: (r) => (yes(r.form_untouched) ? {} : {
      // "other" motors and wheels, and kit wheels on a swerve, are answers the form starts with
      drivetrain: r.drivetrain, motors: r.drive_motor === 'other' ? null : r.drive_motor, wheels: r.wheel_type === 'other' || (r.wheel_type === 'kop' && r.drivetrain === 'swerve') ? null : r.wheel_type === 'kop' ? 'kit of parts' : r.wheel_type,
      weight: weight(r.weight_lb), intake: intake(r.intake_floor, r.intake_source), ...(asked(r) ? { speaker: r.scores_speaker, amp: r.scores_amp, trap: r.scores_trap } : {}), autoNotes: r.most_notes_in_auto, autos: r.autos_listed || null,
    }) },
    { by: 'FRC 4099 The Falcons', file: 'pit_4099.csv', robot: (r) => ({
      drivetrain: r.drivetrain, ...size(r.width_in, r.length_in, false), intake: intake(r.intake_ground, r.intake_source), trap: r.scores_trap, climb: r.can_climb,
      bestAt: yes(r.best_anywhere) || (yes(r.best_at_speaker) && yes(r.best_at_amp)) ? 'both' : yes(r.best_at_speaker) ? 'speaker' : yes(r.best_at_amp) ? 'amp' : null,
    }) },
    { by: 'FRC 1676 and other teams', file: 'pit_1676.csv', robot: (r) => (r.answers_given < 10 ? {} : {
      drivetrain: r.drivetrain?.replace(/^(cots|custom)_/, ''), made: r.drivetrain?.startsWith('cots') ? 'bought' : r.drivetrain?.startsWith('custom') ? 'self-made' : null,
      weight: weight(r.weight_lb), ...size(r.width_with_bumpers_in, r.length_with_bumpers_in, true), underStage: r.height_class === null ? null : yn(r.height_class === 'fits_under_stage'),
      intake: words(r.note_intake), speaker: yn(r.note_scoring && r.note_scoring.includes('speaker')), amp: yn(r.note_scoring && r.note_scoring.includes('amp')), range: words(r.speaker_range), overDefense: { yes: 1, no: 0 }[r.shoots_over_defense], passing: words(r.passing), detection: r.note_detection,
      autoNotes: most(r.auto_amp_side_notes, r.auto_middle_notes, r.auto_source_side_notes), centerNotes: most(r.auto_amp_side_center_notes, r.auto_middle_center_notes, r.auto_source_side_center_notes), fourClose: r.auto_four_close_notes,
      climb: yn(r.endgame && r.endgame.startsWith('onstage')), stage: words(r.endgame), trap: yn(r.trap && r.trap !== 'none'), trapHow: words(r.trap),
    }) },
  ],
  // what scouts saw a robot do, from its observations
  observed: (all) => {
    const g = all.filter((r) => r.total !== null)
    if (g.length < 3) return {}
    const share = (f, rows = g) => (rows.length ? rows.filter(f).length / rows.length : null), total = (f) => g.reduce((a, r) => a + f(r), 0)
    const flag = (v, from) => (v === null ? null : v >= from ? 1 : 0)
    const passed = g.filter((r) => num(r.n.passes)), role = g.filter((r) => r.defense !== null), shots = g.filter((r) => num(r.missed)), made = shots.reduce((a, r) => a + r.n.speaker, 0), tried = made + shots.reduce((a, r) => a + r.missed, 0)
    return {
      seenAuto: flag(total((r) => r.n.autoSpeaker) / g.length, 2), seenAmp: flag(share((r) => r.n.amp >= 2), 0.5), seenPasses: flag(share((r) => r.n.passes >= 3, passed), 1 / 3),
      seenFar: made >= 5 ? flag(shots.reduce((a, r) => a + r.far, 0) / made, 0.5) : null, seenAccuracy: tried >= 10 ? Math.round(100 * made / tried) : null,
      seenClimb: flag(share((r) => r.climbed), 0.5), seenTrap: flag(share((r) => r.n.trap > 0), 0.25), seenDefense: role.length > 2 ? flag(share((r) => r.defense, role), 1 / 3) : null,
    }
  },
  design: [
    { key: 'drivetrain', label: 'Drivetrain', group: 'Drive', type: 'choice' }, { key: 'made', label: 'Drivetrain bought or self-made', group: 'Drive', type: 'choice' }, { key: 'motors', label: 'Drive motors', group: 'Drive', type: 'choice' }, { key: 'wheels', label: 'Wheels', group: 'Drive', type: 'choice' },
    { key: 'seenDefense', label: 'Seen defending in a third of its matches', group: 'Drive', type: 'yes' },
    { key: 'weight', label: 'Weight without battery and bumpers', unit: 'lb', group: 'Size', type: 'number' }, { key: 'length', label: 'Length without bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'width', label: 'Width without bumpers', unit: 'in', group: 'Size', type: 'number' },
    { key: 'lengthBumpers', label: 'Length with bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'widthBumpers', label: 'Width with bumpers', unit: 'in', group: 'Size', type: 'number' }, { key: 'underStage', label: 'Fits under the stage', group: 'Size', type: 'yes' },
    { key: 'intake', label: 'Takes notes from', group: 'Intake', type: 'choice' }, { key: 'detection', label: 'Finds notes with a sensor or camera', group: 'Intake', type: 'yes' },
    { key: 'speaker', label: 'Says it scores in the speaker', group: 'Scoring', type: 'yes' }, { key: 'amp', label: 'Says it scores in the amp', group: 'Scoring', type: 'yes' }, { key: 'bestAt', label: 'Says it is best at', group: 'Scoring', type: 'choice' }, { key: 'range', label: 'Longest speaker shot', group: 'Scoring', type: 'choice' },
    { key: 'overDefense', label: 'Shoots over a defender', group: 'Scoring', type: 'yes' }, { key: 'passing', label: 'Passes notes', group: 'Scoring', type: 'choice' },
    { key: 'autoNotes', label: 'Notes in its best auto, as told', unit: 'notes', group: 'Scoring', type: 'number' }, { key: 'centerNotes', label: 'Centre line notes in auto, as told', unit: 'notes', group: 'Scoring', type: 'number' }, { key: 'fourClose', label: 'Has an auto with the four close notes', group: 'Scoring', type: 'yes' }, { key: 'autos', label: 'Number of autos', unit: 'autos', group: 'Scoring', type: 'number' },
    { key: 'seenAuto', label: 'Seen scoring 2 or more auto speaker notes on average', group: 'Scoring', type: 'yes' }, { key: 'seenAmp', label: 'Seen scoring 2 or more amp notes in most matches', group: 'Scoring', type: 'yes' }, { key: 'seenFar', label: 'Seen scoring mostly from away from the subwoofer', group: 'Scoring', type: 'yes' },
    { key: 'seenAccuracy', label: 'Teleop speaker shots that went in', unit: '%', group: 'Scoring', type: 'number' }, { key: 'seenPasses', label: 'Seen passing 3 or more notes in a third of its matches', group: 'Scoring', type: 'yes' },
    { key: 'climb', label: 'Says it can climb', group: 'Climb', type: 'yes' }, { key: 'stage', label: 'Best endgame, as told', group: 'Climb', type: 'choice' }, { key: 'trap', label: 'Says it scores in the trap', group: 'Climb', type: 'yes' }, { key: 'trapHow', label: 'How it scores in the trap', group: 'Climb', type: 'choice' },
    { key: 'seenClimb', label: 'Seen climbing in most matches', group: 'Climb', type: 'yes' }, { key: 'seenTrap', label: 'Seen scoring in the trap in a quarter of its matches', group: 'Climb', type: 'yes' },
  ],
}
