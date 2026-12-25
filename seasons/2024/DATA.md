# 2024 CRESCENDO: the data

The scouting covers seven events and 3,223 forms, one form per robot per match. FRC 111 WildStang scouted 1,636 robot-matches at two regionals in Illinois and in the Newton Division at the Championship. FRC 4099 The Falcons filled in 1,587 forms at two district events, the Chesapeake District Championship and the Curie Division. The official results cover 17 events, including all seven of those. The rules, points and field shapes are in [season.json](season.json).

## Files
| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_wildstang.csv` | one robot in one qualification match | 1,636 | FRC 111 |
| `cycles_wildstang.csv` | one shot at the speaker in teleop | 5,919 | FRC 111 |
| `pit_wildstang.csv` | one team at one event | 148 | FRC 111 |
| `official_breakdowns_wildstang.csv` | one alliance in one match, with every official score part | 226 | official results, kept by FRC 111 |
| `scouting_4099.csv` | one scout's form for one robot in one match | 1,587 | FRC 4099 |
| `scouting_4099_prescout.csv` | one robot in one match watched on video before the Championship | 348 | FRC 4099 |
| `pit_4099.csv` | one pit form | 64 | FRC 4099 |
| `pit_1676.csv` | one team at the Championship | 600 | FRC 1676 and many other teams |
| `matches.csv` | one alliance in one match | 3,694 | official results |
| `teams.csv` | one team at one event | 909 | official results |
| `season_matches.csv` | one match, anywhere in the world | 16,977 | official results |
| `season_teams.csv` | one team's whole season | 3,474 | official results |
| `events.csv` | one event | 190 | official results |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2024isde1`, `2024isde2` | Israel District Events 1 and 2 | 1 | not scouted, but with score parts in `matches.csv` |
| `2024vaash` | Ashland, Virginia | 1 | 4099, 322 forms |
| `2024ilpe` | Central Illinois Regional | 3 | 111, 382 robot-matches, `qm1` to `qm64` of 70 |
| `2024mdowi` | Owings Mills, Maryland | 4 | 4099, 356 forms |
| `2024iscmp` | Israel District Championship | 4 | not scouted |
| `2024ilch` | Midwest Regional | 5 | 111, 504 robot-matches, all 84 matches |
| `2024chcmp` | Chesapeake District Championship | 6 | 4099, 568 forms |
| `2024new` | Newton Division, Championship | 8 | 111, 750 robot-matches, all 125 matches |
| `2024cur` | Curie Division, Championship | 8 | 4099, 341 forms from 69 matches |
| `2024arc`, `2024dal`, `2024gal`, `2024hop`, `2024joh`, `2024mil` | the other six divisions | 8 | only in `pit_1676.csv` |
| `2024cmptx` | Einstein, Championship finals | 8 | not scouted, not in `teams.csv` |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded" or "not asked", never zero. Yes/no columns are 1 and 0. Scout codes belong to one team's files only: `S01` of WildStang and `S001` of The Falcons are not related.

## Scouting files
### scouting_wildstang.csv

One row per robot and qualification match. The team's scouts filled it in from the stands with their own app, WildRank. It is raw data: the team did not correct it.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team`, `alliance`, `station`, `scouter` | match, robot, driver station and scout code | `2024ilpe`, `qm12`, 12, `111`, `red`, 1 to 3, `S01` |
| `scout_unsure`, `auto_unsure`, `tele_unsure`, `endgame_unsure`; `set_aside_by_team` | the scout doubted the whole form or that part; the team marked the row to be ignored (11 rows) | 0, 1 |
| `auto_start` | starting place across the field | `amp`, `speaker` (middle), `source` |
| `auto_leave` | left the starting zone. Only `2024ilpe`, and often wrong | 0, 1 |
| `auto_note_preload`; `auto_note_wa`, `_wb`, `_wc`; `auto_note_ca`, `_cb`, `_cc`, `_cd`, `_ce` | notes used in auto: the preload; wing notes, a on the amp side, b in front of the speaker, c by the podium; centre line notes, from a on the amp side to e on the source side | 0, 1 |
| `auto_speaker_made`, `auto_speaker_missed`, `auto_amp_made`, `auto_amp_missed` | shots in auto | notes |
| `tele_speaker_made`, `tele_speaker_missed` | speaker shots in teleop. Amplified or not was not recorded | notes |
| `tele_subwoofer_made`, `tele_subwoofer_missed`, `tele_field_made`, `tele_field_missed` | the same shots by place: against the subwoofer, or anywhere else | notes |
| `tele_amp_made`, `tele_amp_missed`, `trap_made`, `trap_missed` | amp notes in teleop; tries at the trap | notes |
| `passes` | notes thrown towards a partner. Not at `2024ilpe` | 0 to 28 |
| `endgame` | how the robot ended the match | `climbed`, `parked`, `failed_climb`, `no_attempt` |
| `broke_down` | stopped working | 0, 1 |
| `strategist`, `rank_in_alliance`, `rank_ties_allowed` | a second person (scout code) compared the three partners: in order, 1 is best; and in a rating where ties are possible, only `2024ilpe` | 1 to 3 |
| `role` | main job in the match. Only `2024new` | `cycler`, `cleanup`, `feeder`, `source_defender`, `blocker`, `none` |
| `official_endgame`, `official_leave` | what the referees gave this robot, for checking the scouts. Only `2024ilpe` up to `qm54` and `2024ilch` up to `qm59` | `none`, `parked`, `stage_left`, `center_stage`, `stage_right`; 0, 1 |

### cycles_wildstang.csv
The teleop speaker shots of the same matches, one by one. The sums match `scouting_wildstang.csv` exactly. A robot without a speaker shot has no rows.

| Column | Meaning | Values |
|---|---|---|
| `event` to `scouter`, `phase` | as above; `phase` is always `teleop` | |
| `shot` | order inside the match. This is not a time | 1 to 18 |
| `zone` | where the robot shot from. These are zones, not measured positions | `subwoofer`, `field` |
| `made` | went in | 0, 1 |

### pit_wildstang.csv
What teams told the pit scouts about their robots.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team`, `scouter`, `scout_unsure`, `form_untouched` | as above. `form_untouched` = 1 means only default answers. Leave those 13 rows out | 0, 1 |
| `drivetrain`, `drive_motor`, `wheel_type` | drive, motor and wheels. The defaults were `tank`, `other` and `kop` (kit of parts wheel) | `swerve`, `tank`, `other`; `neo`, `kraken`, `falcon`, `vortex`, `other`; `treaded`, `kop`, `rev`, `colson`, `tpu`, `other` |
| `weight_lb` | weight without battery and bumpers | pounds |
| `scores_speaker`, `scores_amp`, `scores_trap`, `intake_floor`, `intake_source` | what the team says the robot can do | 0, 1 |
| `autos_listed`, `most_notes_in_auto` | autos the team described; notes in the longest of them, with the preload | 0 to 11; 0 to 7 |
| `auto_plans` | the autos, split by a vertical bar. Each is a start place and its steps. `wa` to `ce` are the notes named above | `subwoofer_center: preload > leave > wb` |

### official_breakdowns_wildstang.csv
The official result in full detail, for `2024ilpe` `qm1` to `qm54` and `2024ilch` `qm1` to `qm59`. This is not scouting. It is here because it shows what the shared files do not, such as amplified notes at these two events.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `alliance`, `team1` to `team3`, `score`, `opp_score`, `result` | the match, its robots and the final scores | `W`, `L`, `T` |
| `auto_points`, `teleop_points`, `foul_points`, `adjust_points` | parts of the score. Here `teleop_points` includes the stage points | points |
| `leave1` to `leave3`, `leave_points` | which robots left the starting zone, and the points | 0, 1; 2 points each |
| `auto_speaker_notes`, `auto_amp_notes`, `tele_speaker_notes_plain`, `tele_speaker_notes_amplified`, `tele_amp_notes` | notes scored | 5, 2, 2, 5 and 1 points each |
| `notes_for_melody`, `melody_threshold` | the five note columns added up, and how many were needed | 15 or 18 needed |
| `endgame1` to `endgame3` | how each robot ended the match | `none`, `parked`, `stage_left`, `center_stage`, `stage_right` |
| `trap_left`, `trap_center`, `trap_right`; `mic_left`, `mic_center`, `mic_right` | note in that trap (5 points); high note on that microphone | 0, 1 |
| `park_points`, `onstage_points`, `harmony_points`, `trap_points`, `spotlight_points`, `stage_points` | parts of the stage score and their sum | points |
| `coop_button`, `coop_bonus`, `melody_rp`, `ensemble_rp`, `ensemble_from_g424`, `rp` | this alliance pressed the coopertition button; both did; the two bonuses; ensemble given because the opponent broke rule G424 (11 rows); all ranking points of the match | 0, 1; `rp` 0 to 4 |
| `fouls_committed`, `tech_fouls_committed` | by this alliance. The opponent gets 2 and 5 points for each | count |

### scouting_4099.csv
One row per form. The team does not say how the forms were collected.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `alliance`, `station`, `team`, `scouter` | as the scout entered them | |
| `on_schedule`, `entry` | `on_schedule` = 0 does not fit the official schedule (33 rows); `entry` = 2 is a second form for the same robot and match | 0, 1; 1, 2 |
| `auto_speaker`, `auto_amp`, `tele_speaker`, `tele_amp`, `trap` | notes scored. Misses were not recorded | notes |
| `auto_leave`, `auto_centerline` | left the starting zone; went for a centre line note (unclear, see "Watch out") | 0, 1 |
| `passes` | notes passed. Only `2024chcmp` and `2024cur` | 0 to 15 |
| `parked`, `climbed`, `harmonized`, `climb_speed`, `disabled` | end of the match (`harmonized` means it shared a chain); speed of the climb; stopped or was disabled | 0, 1; `slow`, `fast` |
| `driver_rating`, `driver_rating_1to5` | how well it was driven, as a word and a number | `very_poor`, `poor`, `average`, `fluid`, `very_fluid` |
| `defense_time`, `defense_time_0to4` | how much it played defence | `never`, `rarely`, `sometimes`, `often`, `very_often` |
| `defense_skill`, `defense_skill_1to5`, `counter_defense`, `counter_defense_1to5` | how well it played defence; how well it coped with being defended. | `very_poor`, `poor`, `okay`, `good`, `very_good` |

### scouting_4099_prescout.csv
Curie teams watched on video before the Championship, up to five matches each. `scouted_for` is always `2024cur`, and `video_match` (1 to 5) is only the order. The columns from `scouter` on are the same as in `scouting_4099.csv`. The original event and match are not known, so it cannot be joined to scores. Team 7427 was not in the Curie Division.

### pit_4099.csv
Pit forms from `2024vaash` and `2024mdowi`, for 52 different teams.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team`, `entry` | a team can have up to four forms at one event | 1 to 4 |
| `programming_language`, `drivetrain` | as told by the team | `java`, `python`, `c++`, `kotlin`; `swerve`, `tank`, `mecanum` |
| `uses_neo_motors`, `scores_trap`, `can_climb`, `width_in`, `length_in` | `can_climb` was asked only at `2024mdowi`. Sizes are with or without bumpers, not marked which | 0, 1; inches |
| `intake_ground`, `intake_source`, `prefers_intake`, `best_at_speaker`, `best_at_amp`, `best_anywhere` | where it takes notes and what it prefers; where the team says it scores best | 0, 1; `ground`, `source`, `both`, `none` |

### pit_1676.csv
A shared online table for all eight Championship divisions. FRC 1676 set it up, and teams filled in their own row.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team`, `drivetrain`, `height_class`, `weight_lb`, `width_with_bumpers_in`, `length_with_bumpers_in` | division and team; bought (`cots`) or self-made (`custom`) drive; fits under the stage or not; weight and size | `cots_swerve`, `custom_swerve`, `cots_tank`, `custom_tank`, `other`; `fits_under_stage`, `taller_than_stage`; pounds, inches |
| `note_intake`, `note_scoring` | where it takes notes and where it scores them | `floor`, `source`, `floor_and_source`; `speaker`, `amp`, `speaker_and_amp` |
| `speaker_range`, `shoots_over_defense` | longest shot; can shoot over a defender | `subwoofer`, `up_to_podium`, `entire_wing`; `yes`, `no`, `unknown` |
| `passing`, `note_detection` | how it passes; finds notes with a sensor or camera | `over_stage`, `under_stage`, `both`, `none`; 0, 1 |
| `auto_amp_side_notes`, `auto_middle_notes`, `auto_source_side_notes`; `auto_amp_side_center_notes`, `auto_middle_center_notes`, `auto_source_side_center_notes` | most notes in an auto from that start; how many of them come from the centre line | 0 to 7, some halves; 0 to 4 |
| `auto_four_close_notes`, `answers_given` | has an auto from the middle that scores the four close notes; how many of the 20 questions were answered | 0, 1; 0 to 20 |
| `endgame`, `trap` | what it can do on the stage | `none`, `park`, `onstage_solo`, `onstage_with_partner`; `none`, `from_floor`, `while_onstage` |
| `epa`, `epa_auto`, `epa_teleop`, `epa_endgame`, `epa_melody_rp`, `epa_ensemble_rp` | ratings from [Statbotics](https://www.statbotics.io) just before the Championship | points; the last two are about the chance of that ranking point |

## Official files
`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv` and `events.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md). In 2024 there are no EPA columns in `teams.csv` and `season_teams.csv`, and no `epa_history.csv`. Use the OPR columns.

`rp1` is the melody ranking point (enough notes) and `rp2` is the ensemble ranking point (stage points). These columns of `matches.csv` belong to this season only. Each value is for the whole alliance. They, and also `time`, `rp1`, `rp2`, `pred_score` and `win_prob`, are filled only for `2024isde1` and `2024isde2` (306 rows).

| Column | Meaning | Worth |
|---|---|---|
| `auto_leave_points`, `auto_note_points` | auto points for leaving the starting zone (2 per robot) and for notes | already points |
| `auto_notes` | notes scored in auto | speaker 5 points, amp 2 points per note |
| `teleop_notes`, `teleop_note_points` | notes scored in teleop, without the trap; the points for them, the same as `teleop` | see the next columns; already points |
| `amp_notes` | amp notes, auto and teleop together | auto 2 points, teleop 1 point |
| `speaker_notes` | speaker notes, auto and teleop together, amplified ones included | auto 5 points, teleop 2 points, amplified 5 points |
| `amplified_notes` | the amplified part of `speaker_notes` | 5 points per note |
| `park_points`, `onstage_points`, `harmony_points` | robots parked in the stage zone, hanging from a chain, sharing a chain | already points: 1 per robot, 3 per robot, 2 per extra robot |
| `trap_points`, `spotlight_points` | notes in a trap; hanging robots under a high note | already points: 5 per note, 1 per robot |

Check: `amp_notes` + `speaker_notes` = `auto_notes` + `teleop_notes`, `auto` = leave points + note points, and `endgame` = the five stage columns added up. These rules rebuild the score exactly in all 306 rows, and in all 226 rows of `official_breakdowns_wildstang.csv`.

## Watch out
- `teleop` in `matches.csv` never includes `endgame`. `teleop_points` in `official_breakdowns_wildstang.csv` does include the stage.
- The melody point needed 18 notes at normal events, 21 at district championships (rule change of 19 March 2024, the day `2024iscmp` began) and 25 at the Championship. With coopertition it was 15, 18 and 21. Do not compare melody rates across those levels.
- There are no ranking point bonuses in playoffs. Use only `level` = `qm` for `rp1` and `rp2`.
- `rp2` is often a gift: 21 of its 34 points came with fewer than 10 stage points. All 21 have at least 10 foul points, which fits rule G424.
- `2024vaash`: blue has a score of 0 in `qm18` and in `f1m2`. In `f1m2` it also has a `foul` of -31. Leave both rows out of averages.
- `alliance`, `captain` and `pick` in `teams.csv` are filled in only for `2024iscmp`.
- WildStang: use `official_leave`, not `auto_leave`. 36 robots with `climbed` were officially only parked, and 66 of 71 with `failed_climb` still earned the park point.
- WildStang: the app lost some auto pickups, so an empty cell means "unknown". At `2024ilpe` and in 22 rows of `2024ilch`, `wb` and `cc` are missing. In the other 482 rows of `2024ilch`, `wc`, `cb`, `cc` and `ce` are missing. `2024new` has none. Compare only notes that were recorded.
- WildStang pit: `weight_lb` has impossible values, such as 22 (2767) and 150 (3354) at `2024new`. 0 can also mean that nobody asked.
- 4099: keep only `on_schedule` = 1 before you join; `qf23` (836) and `qm1033` (2421) are typing mistakes. Keep only `entry` = 1, or average both forms (39 robot-matches).
- 4099: 170 rows have both `parked` and `climbed`. Count them as climbed. At `2024chcmp` and `2024cur` the published file has leave and centre line under each other's name. They are the right way round here.
- 4099: do not compare `auto_centerline` between events. It is ticked for 88% of robots with exactly two auto notes at `2024chcmp`, but for 27% at `2024mdowi`, where 270 rows have no answer.
- 4099: accuracy cannot be calculated, because misses were not recorded. At `2024cur` only 78 of 248 alliances have all three robots.
- 1676: anyone could edit the table, and answers are the teams' own claims. The forum thread reports false changes that were later repaired.
- 1676: 118 teams have no answers and 141 have only one. For robot profiles use `answers_given` of 10 or more (217 teams). `none` is an answer, an empty cell is not. Teams 9610 and 9739 did not play.

## How close is the scouting to the real scores?
First, notes and climbs counted by WildStang, compared with the official counts. This uses the 224 alliances with three scouted robots and a full official breakdown. 100% means that they agree on average.

| What | `2024ilpe` (106 alliances) | `2024ilch` (118 alliances) | Average miss, both events |
|---|---|---|---|
| Auto speaker notes | 95.4% | 99.0% | 0.8 |
| Teleop speaker notes | 94.3% | 90.4% | 1.0 |
| Teleop amp notes | 95.5% | 90.8% | 0.6 |
| All amp and speaker notes | 95.3% | 92.7% | 1.6 |

"Average miss" is the number of notes per alliance and match; an alliance scored 16 on average. For single robots, climbed or not agrees with the referees in 93% of 676 cases. `auto_leave` agrees in only 237 of 322; in 70 of the other 85 the scout missed that the robot left.

Second, points calculated from the scouting for all seven events, again only for alliances with three scouted robots. "r" shows how well two numbers rise and fall together: 1 is perfect.

| Team, event | Alliances | Auto points, average miss | Auto r | Teleop notes and points, r | Endgame points, average miss | Endgame r |
|---|---|---|---|---|---|---|
| 111, `2024ilpe` | 126 | 3.4 | 0.83 | 0.88 | 1.1 | 0.85 |
| 111, `2024ilch` | 168 | 4.7 | 0.74 | 0.88 | 1.0 | 0.91 |
| 111, `2024new` | 250 | 5.6 | 0.86 | 0.89 | 1.0 | 0.94 |
| 4099, `2024vaash` | 81 | 2.8 | 0.86 | 0.91 | 0.8 | 0.83 |
| 4099, `2024mdowi` | 100 | 3.4 | 0.88 | 0.92 | 0.8 | 0.83 |
| 4099, `2024chcmp` | 129 | 4.2 | 0.78 | 0.79 | 1.0 | 0.89 |
| 4099, `2024cur` | 78 | 4.4 | 0.71 | 0.83 | 1.0 | 0.94 |

- For WildStang, leave points come from `official_leave` where it exists, and a failed climb counts as parked.
- At `2024new` nobody recorded leaving, so the scouted auto points are 4.7 too low on average. Most of the miss there is those leave points.
- Teleop points cannot be calculated exactly, because the scouts did not record which notes were amplified. The table therefore compares the number of notes with the points.
- Two 4099 scouts on the same robot (39 cases) agree on the climb 32 times. Their teleop speaker counts differ by 1.3 notes on average.

## Credit and licence
| File | Team | Link | Licence |
|---|---|---|---|
| `scouting_wildstang.csv`, `cycles_wildstang.csv`, `pit_wildstang.csv`, `official_breakdowns_wildstang.csv` | FRC 111 WildStang | [2024_scouting_data](https://github.com/wildstang/2024_scouting_data) | MIT, Copyright (c) 2024 WildStang Robotics Program |
| `scouting_4099.csv`, `scouting_4099_prescout.csv`, `pit_4099.csv` | FRC 4099 The Falcons | [ScoutingAppData](https://github.com/team4099/ScoutingAppData) | MIT, Copyright (c) 2023 The Falcons |
| `pit_1676.csv` | FRC 1676 The Pascack PI-oneers, with answers from many teams | [forum thread](https://www.chiefdelphi.com/t/462291) | no formal licence. The post invites others to use the table and to tell more teams about it |

- **WildStang and 4099 files:** if you copy them or a large part of them, you must keep the copyright line and the licence text. They are in [wildstang111-2024.txt](../../docs/licenses/wildstang111-2024.txt) and [falcons4099-2024.txt](../../docs/licenses/falcons4099-2024.txt).
- **1676 file:** credit the team and link to the thread. There is no licence, so ask before you use the data for anything other than FRC and learning. Its `epa` columns come from Statbotics, so credit Statbotics too.
- **Official breakdowns:** WildStang saved them from [The Blue Alliance](https://www.thebluealliance.com), which gets them from *FIRST*. Credit both.
- **Changes made here:** the teams' files were turned into tables. Codes became words, scout names became codes, and comments were removed. Official endgame and leave results were put next to the WildStang rows, and schedule checks were added to the 4099 rows.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md) and [DATA-SOURCES.md](../../docs/DATA-SOURCES.md).
