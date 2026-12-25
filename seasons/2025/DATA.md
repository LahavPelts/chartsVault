# 2025 REEFSCAPE: the data

The scouting covers five events and about 2,170 robot-matches. FRC 111 WildStang scouted every qualification match of a regional in Minnesota. FRC 195 CyberKnights did the same at a district event in Connecticut. FRC 4915 Spartronics scouted two district events and, together with FRC 2412 Robototes and FRC 4512 Otter Chaos, the Pacific Northwest District Championship. The official results cover 16 events, including all five of those. The rules, points and field shapes are in [season.json](season.json).
## Files
| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_wildstang.csv` | one robot in one qualification match | 486 | FRC 111 |
| `pit_wildstang.csv` | one team | 49 | FRC 111 |
| `official_breakdowns_wildstang.csv` | one alliance in one match, official detail | 192 | official results, kept by FRC 111 |
| `reef_branches_wildstang.csv` | one reef branch that held a coral, official detail | 1,951 | official results, kept by FRC 111 |
| `scouting_195.csv` | one robot in one qualification match | 468 | FRC 195 |
| `scouting_spartronics.csv` | one scout's sheet for one robot in one match | 1,731 | FRC 4915, 2412 and 4512 |
| `pit_spartronics.csv` | one pit sheet for one team | 124 | FRC 4915 |
| `pit_1676.csv` | one team at the Championship | 601 | FRC 1676, filled in by many teams |
| `matches.csv` | one alliance in one match | 3,546 | official results |
| `teams.csv` | one team at one event | 911 | official results |
| `season_matches.csv` | one match, anywhere in the world | 17,846 | official results |
| `season_teams.csv` | one team's whole season | 3,690 | official results |
| `events.csv` | one event | 203 | official results |
| `epa_history.csv` | one team after one match | 10,638 | official results |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2025isde1` | Israel District Event 1 | 1 | not scouted |
| `2025mndu2` | Northern Lights Regional, Minnesota | 1 | 111, all 81 qualification matches |
| `2025wasam` | Sammamish, Washington | 2 | 4915, 62 matches, 317 robot-matches |
| `2025waahs` | Auburn, Washington | 4 | 4915, 72 matches, 417 robot-matches |
| `2025cthar` | Hartford, Connecticut | 5 | 195, all 78 qualification matches |
| `2025iscmp` | Israel District Championship | 5 | not scouted |
| `2025pncmp` | Pacific Northwest District Championship | 6 | 4915, 2412 and 4512, matches 1 to 85 of 100, 508 robot-matches |
| `2025arc`, `2025cur`, `2025dal`, `2025gal`, `2025hop`, `2025joh`, `2025mil`, `2025new` | the eight Championship divisions | 8 | not scouted, but listed in `pit_1676.csv` |
| `2025cmptx` | Einstein, Championship finals | 8 | not scouted |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded", never zero. There is one exception, explained under `scouting_spartronics.csv`. Yes/no columns are 1 and 0.
## Scouting files
These columns mean the same in every scouting file: `event`, `match` and `match_number` say when, `alliance` is `red` or `blue`, `station` is the place in the official line-up (1 to 3), and `team` is the robot. `auto_` is the first 15 seconds and `tele_` the rest of the match. Coral levels are `l1` (the trough) to `l4` (the top branches).
### scouting_wildstang.csv
One row per robot and qualification match. The team's scouts filled it in with their own app, WildRank. It is raw data: the team did not correct it.

| Column | Meaning | Values |
|---|---|---|
| `scouter`, `note_scouter`, `scout_unsure` | codes for who counted and who ranked; the scout ticked "unsure" (54 rows) | `S01` to `S25`; 0, 1 |
| `auto_start` | where the robot started | `barge_side`, `center`, `processor_side` |
| `auto_leave` | left the starting line in auto, as the scout saw it | 0, 1 |
| `auto_coral_l1`, `auto_coral_l2l3`, `auto_coral_l4`, and the same with `tele_` | coral scored. Levels 2 and 3 were one button | count |
| `auto_coral_missed`, `tele_coral_missed` | coral missed or dropped, all levels together | count |
| `*_algae_processor`, `*_algae_net`, `*_algae_dropped` | algae in the processor, in the net, or dropped | count |
| `crossed_field`, `broke_electrical`, `broke_mechanical` | went to the other half in teleop; something broke | 0, 1 |
| `endgame` | climb. Parking was not a choice on the form | `deep`, `shallow`, `failed`, `no_attempt` |
| `driver_skill` | the scout's impression of the driving | 1 (worst) to 5 (best) |
| `rank_in_alliance`, `foul_prone` | a lead scout's order of the three partners, and whether the robot fouls a lot | 1 (best) to 3; 0, 1 |
| `auto_coral`, `tele_coral` | calculated: sum of the levels | count |
| `official_leave`, `official_endgame` | what the referees gave this robot, for checking the scouts | 0, 1; `none`, `parked`, `shallow`, `deep` |
### pit_wildstang.csv
What teams told the pit scouts. These are claims, not observations.

| Column | Meaning | Values |
|---|---|---|
| `scouter`, `scout_unsure`, `weight_lb` | who asked, whether they were unsure, and the robot weight (empty for 3 teams) | code; 0, 1; pounds |
| `drivetrain`, `drive_motor`, `wheel_type` | how the robot drives | words such as `swerve`, `kraken`, `spikey` |
| `codes_in_java`, `auto_start_barge`, `auto_start_center`, `auto_start_processor` | programs in Java; has an auto from this place | 0, 1 |
| `coral_from_station`, `coral_from_floor`, `algae_from_reef`, `algae_from_floor` | where it can pick up | 0, 1 |
| `scores_l1` to `scores_l4`, `scores_processor`, `scores_net`, `climbs_shallow`, `climbs_deep` | where it can score, and which cages it can climb | 0, 1 |
### official_breakdowns_wildstang.csv
Official score details for all 96 matches of `2025mndu2`, playoffs included. Nobody scouted this. It has more detail than `matches.csv`. All coral of an alliance = `auto_coral_l1` + `tele_coral_l1` + `final_coral_l2` + `final_coral_l3` + `final_coral_l4`.

| Column | Meaning | Values |
|---|---|---|
| `team1` to `team3`, `score`, `opp_score`, `result` | line-up and final score | team numbers; points; `W`, `L` |
| `auto_points`, `teleop_points`, `foul_points`, `adjust_points` | parts of the score. Here `teleop_points` includes the barge points | points |
| `leave1` to `leave3`, `leave_points` | each robot left the starting line, in the order of `team1` to `team3` | 0, 1; points |
| `auto_coral_l1` to `auto_coral_l4`, `auto_coral_points` | coral on the reef at the end of auto | count; points |
| `tele_coral_l1`, `final_coral_l2` to `final_coral_l4`, `tele_coral_points` | trough coral from teleop only; branches filled at the end, auto coral included; points for teleop coral | count; 0 to 12; points |
| `algae_processor`, `algae_net`, `algae_points` | algae. The net count includes balls thrown by the human player | count; points |
| `endgame1` to `endgame3`, `barge_points` | where each robot ended | `none`, `parked`, `shallow`, `deep`; points |
| `coop_met` | the official co-op flag. Do not use it, see "Watch out" | 0, 1 |
| `auto_rp`, `coral_rp`, `barge_rp`, `rp` | bonus points earned, and all ranking points of the match. Qualification only | 0, 1; 0 to 6 |
| `minor_fouls_committed`, `major_fouls_committed`, `committed_g410`, `committed_g418`, `committed_g428`, `committed_g206` | fouls by this alliance. The numbered ones cost a bonus: knocked off opponent coral, touched an opponent cage, touched a climbing opponent, and teamed up with the opponent for ranking points. G410 and G206 never happened here | count; 0, 1 |
### reef_branches_wildstang.csv
The same official matches, branch by branch. A branch that is not listed stayed empty for the whole match. `CD` and `EF` are on the processor side, `IJ` and `KL` on the cage side.

| Column | Meaning | Values |
|---|---|---|
| `level`, `branch` | which branch | 2 to 4; `A` to `L` |
| `face` | side of the reef. `AB` faces the alliance's own drivers, `GH` is the far side | `AB`, `CD`, `EF`, `GH`, `IJ`, `KL` |
| `x_m`, `y_m` | position on the field, as in [season.json](season.json) | metres |
| `after_auto`, `at_end` | held a coral after auto, and at the end | 0, 1 |
### scouting_195.csv
One row per robot and qualification match at Hartford. It is the only file with misses for each level, pickup sides and climb timing.

| Column | Meaning | Values |
|---|---|---|
| `team_match_number`, `scouting_status`, `no_show` | the team's 1st, 2nd, 3rd match and so on; state of the sheet; the robot did not play | 1 to 12; `scouted`, `reviewed`, `under_review`, `not_scouted`; 0, 1 |
| `auto_start` | starting place seen by the robot's own drivers. Left is the cage side | `left`, `left_center`, `center`, `right_center`, `right` |
| `auto_leave` | left the starting line in auto | 0, 1 |
| `*_coral_l1` to `*_coral_l4`, `*_coral_missed_l1` to `*_coral_missed_l4` | coral scored and missed on each level | count |
| `*_algae_removed`, `*_algae_processor`, `*_algae_net`, `tele_algae_missed_processor`, `tele_algae_missed_net` | algae taken off the reef, put in the processor, put in the net, and missed | count |
| `tele_algae_opponent_processor`, `tele_algae_from_opponent_side` | algae put in the other alliance's processor; algae picked up on the other side of the field | count |
| `*_station_left_pickups`, `*_station_right_pickups` | coral taken at each coral station, left and right as the drivers see it | count |
| `endgame` | how the robot ended | `no_attempt`, `parked`, `failed_shallow`, `failed_deep`, `shallow`, `deep` |
| `climb_start_seconds_left` | time on the clock when the robot went to climb. Only for the 116 climbs and failed climbs | 2 to 60 seconds |
| `piece_stuck`, `subsystem_broke`, `broke_down`, `played_defense`, `was_defended`, `coral_from_ground`, `coral_direct_from_station`, `shot_algae_at_net` | a coral got stuck; a part broke; the robot stopped working; it defended; it was defended; it was seen picking up from the floor or straight from the station, or shooting at the net | 0, 1 |
| `auto_coral`, `tele_coral`, `tele_coral_missed` | calculated: sums of the levels | count |
| `scouted_auto_points`, `scouted_tele_points` | calculated with the official values: leave, coral and algae in auto; coral and algae in teleop, without the endgame | points |
### scouting_spartronics.csv
One row per sheet, so a robot can have several rows in one match. The form changed from event to event, so some columns are filled in at only one or two events.

**Empty counts:** on `full` sheets an empty count means that the scout entered nothing, which nearly always means zero. The calculated totals treat it as zero.

| Column | Meaning | Values |
|---|---|---|
| `sheet`, `sheets_for_robot` | number of this sheet, and how many there are for this robot and match | 1 to 4 |
| `form` | `counts_only` marks 506 sheets at `2025pncmp` that have only coral and algae counts | `full`, `counts_only` |
| `on_schedule`, `on_field`, `auto_leave` | the team really played that match; the robot was on the field (`2025pncmp` only); it left the starting line in auto | 0, 1 |
| `*_coral_l1` to `*_coral_l4`, `*_coral_l2l3` | coral scored on each level. `2025wasam` has levels 2 and 3 together, instead of the two single columns | count |
| `auto_coral_missed`, `tele_coral_missed` | coral missed. Auto at `2025waahs` and `2025pncmp`, teleop at `2025pncmp` only | count |
| `*_algae_removed` | took algae off the reef | 0, 1 |
| `*_algae_processor`, `*_algae_net`, `*_algae_missed`, `*_algae_scored`, `algae_goals` | algae. `2025wasam` has only `*_algae_scored` and where (`algae_goals`), the other events have the first two, and only `2025pncmp` has `*_algae_missed` | count; `none`, `processor`, `net` |
| `climb` | climb. Parking was not recorded | `no_climb`, `shallow`, `deep` |
| `defense` | how much the robot defended. Not at `2025wasam` | `none`, `partial`, `whole_match` |
| `issues` | problems, joined by a vertical bar | such as `stuck_piece`, `auto_stop`, `broke`, `no_show` |
| `performance_rating` | how close to its best the robot looked. `2025pncmp` only | 1 to 5 |
| `auto_coral`, `tele_coral` | calculated: sum of the levels | count |
### pit_spartronics.csv
What teams told the pit scouts at the same three events. `sheet` is 2 for a second visit.

| Column | Meaning | Values |
|---|---|---|
| `drivetrain`, `weight_lb` | type of drive and weight | `swerve`, `tank`, `other`; pounds |
| `coral_from_station`, `coral_from_floor`, `scores_l1` to `scores_l4`, `scores_processor`, `scores_net`, `removes_algae_l2`, `removes_algae_l3` | where it picks up coral, where it can score, and whether it takes algae off the reef | 0, 1 |
| `climb` | which cage it climbs. Empty means none, or not asked | `deep`, `shallow` |
| `drive_practice_hours` | hours of driving practice. Only 17 answers, all at `2025pncmp` | hours |
### pit_1676.csv
A shared table that teams filled in about their own robots just before the Championship. All 601 division teams are listed, but only 226 have an answer.

| Column | Meaning | Values |
|---|---|---|
| `team_name`, `drivetrain` | team name and type of drive. Long names are cut off | text |
| `weight_lb`, `bumper_weight_lb`, `width_with_bumpers_in`, `length_with_bumpers_in` | weight without bumpers, weight of the bumpers, and size | pounds; inches |
| `coral_intake`, `coral_levels`, `algae_intake`, `algae_scoring`, `endgame` | what the team says it can do | words from the form |
| `auto_cage_side_*`, `auto_processor_side_*`, `auto_far_center_*`, `auto_close_center_*` | the most coral on each level, and algae, that the team claims for an auto from this place. 3.5 means "3 or 4" | count |
| `answers_given`, `suspect` | number of cells the team filled in; 1 marks a row with impossible values | 0 to 19; 0, 1 |
| `epa`, `epa_auto`, `epa_teleop`, `epa_endgame`, `epa_auto_rp`, `epa_coral_rp`, `epa_barge_rp` | Statbotics rating before the Championship and its parts. Not a claim by the team | points; chance of the bonus |
## Official files
`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md). These columns exist only in 2025. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `auto_leave_points` | points for robots that left their starting line | already points: 3 per robot |
| `auto_coral`, `teleop_coral` | coral scored in auto and in teleop, all levels | see the points columns |
| `auto_coral_points` | points for auto coral | already points: L1 3, L2 4, L3 6, L4 7 |
| `teleop_coral_points` | points for teleop coral | already points: L1 2, L2 3, L3 4, L4 5 |
| `coral_l1` to `coral_l4` | coral on each level at the end, auto coral included | as above |
| `processor_algae` | algae in the processor, auto and teleop together | 6 points each |
| `net_algae` | algae in the net, human player throws included | 4 points each |
| `barge_points` | points for parking and climbing, always the same as `endgame` | already points: park 2, shallow 6, deep 12 per robot |

The parts add up like this: `auto` = `auto_leave_points` + `auto_coral_points`, and `teleop` = `teleop_coral_points` + 6 x `processor_algae` + 4 x `net_algae`. Algae scored in auto is counted in `teleop`.

The ranking points, only in qualification matches:

- `rp1` is the auto bonus: every robot that takes part leaves, and the alliance scores at least one coral in auto.
- `rp2` is the coral bonus: at least 5 coral on every level, or on three levels if both alliances have 2 algae in the processor. At the Championship it was 7.
- `rp3` is the barge bonus: at least 14 barge points. At the Championship it was 16.
- A win is worth 3 ranking points and a tie 1.
## Watch out
- The coral and barge bonuses were harder at the Championship. Do not compare `rp2` and `rp3` rates of week 8 with earlier weeks.
- `rp1`, `rp2` and `rp3` are always 0 in playoff matches. Use only `level` = `qm` for bonus rates.
- `rp3` is 1 with too few barge points in 43 alliances. An opponent's foul on a cage or a climbing robot gives the bonus away.
- `net_algae` includes balls thrown by human players. For the net scoring of a robot, use scouting, not OPR or `net_algae_epa`.
- `teleop_coral_epa` is too high for teams at `2025pncmp` and at the Championship, by 1.3 to 2.2 coral on average, because the source counted some auto coral twice. In `season_teams.csv` it affects teams that played late in the season. `matches.csv` is corrected, and the `_points_epa` columns are not affected.
- `foul` includes corrections by the referees at `2025isde1`: two alliances have -3, and two have an odd number.
- Two alliances (`2025mndu2` qm3 red and `2025isde1` qm6 red) have more points than the coral on their reef explains. An auto coral was probably knocked off and scored again.
- Einstein (`2025cmptx`) has only playoff matches, so no ranks. The draft order (`alliance`, `captain`, `pick`) is filled in only for `2025iscmp`.
- `coop_met` in the breakdown file is 1 for only one of the two alliances, and in 9 matches it is 1 although the other alliance did not have its two balls. Use `algae_processor` >= 2 on both sides instead.
- Reef branches: to compare red with blue, use `branch` or `face`, not `x_m` and `y_m`. The field is rotated, not mirrored.
- WildStang: parked robots appear as `no_attempt` or `failed`, and 86 robots that left have no `auto_leave` tick. Use `official_endgame` and `official_leave`. `rank_in_alliance`, `foul_prone` and `note_scouter` are empty for 6 matches.
- WildStang pit: `other` and `kop` were the form's first choices, so they can mean "not asked". Weights of 58 and 60 lb are doubtful.
- Team 195: 24 rows have no counts: 18 were not scouted and 6 robots did not show up. Drop them from averages.
- Team 195: two rows (qm26 team 155 and qm41 team 3146) say `no_show` but have real counts. `auto_algae_net` is 0 in every row.
- Spartronics: average the sheets of a robot first (`event`, `match`, `team`), then add robots together. Otherwise some robots count two to four times. Not every robot was scouted in every match, above all at `2025wasam`, so check that all three are there.
- Spartronics: keep only `on_schedule` = 1. In the other 18 sheets the match or team number is a typing mistake.
- Spartronics: one sheet has -1 in `auto_coral_l2` (`2025pncmp` qm20, team 9023). Team 2557 has 15 to 20 trough coral in seven matches at `2025waahs`. That is unusual, but the values were left as entered.
- 1676: use `answers_given` > 0 and `suspect` = 0. The other rows are empty or impossible. All pit files hold what teams said about themselves, and many teams did not answer.
- Nobody recorded the time or place of single scores, so cycle times and shot maps cannot be made from this season.
## How close is the scouting to the real scores?
The table uses only alliances with all three robots scouted. A percentage is the scouted total divided by the official total. 100% means that they agree on average. Several sheets for one robot were averaged first.

| Team, event | Alliances | All coral | Average miss | L1 | L2 and L3 | L4 | Auto coral | Processor | Net |
|---|---|---|---|---|---|---|---|---|---|
| 111, `2025mndu2` | 162 | 96.2% | 1.1 | 99.8% | 93.7% | 96.5% | 106.5% | 105.4% | 40.8% |
| 195, `2025cthar` | 150 | 98.7% | 1.2 | 89.6% | 99.7% | 101.0% | 103.2% | 97.5% | 18.7% |
| 4915, `2025wasam` | 75 | 94.8% | 1.0 | 92.3% | 94.9% | 95.6% | 103.7% | not split | not split |
| 4915, `2025waahs` | 130 | 96.9% | 1.3 | 97.9% | 95.9% | 97.2% | 96.3% | 100.0% | 69.9% |
| `2025pncmp`, `full` sheets | 70 | 96.0% | 2.0 | 91.0% | 95.1% | 99.2% | 98.0% | 86.7% | 61.3% |
| `2025pncmp`, `counts_only` sheets | 164 | 90.0% | 3.6 | 83.4% | 87.2% | 96.6% | 96.6% | 90.6% | 53.4% |

"Average miss" is the number of coral per alliance and match.

- **The missing net balls come from human players.** After a processor ball, the opponent's human player may throw it into the net, and robot scouts do not count that. The missing net balls follow the opponent's processor balls closely (correlation 0.92 at `2025mndu2` and 0.97 at `2025cthar`). At `2025mndu2` human players seem to have scored about 85% of the processor balls (109 of 129), and at `2025cthar` about 88% (213 of 243).
- WildStang, robot by robot: the climb result agrees with the referees in 95% of rows and `auto_leave` in 79%. In 14 rows the scout saw a deep climb, but the referees gave only a park.
- Team 195 has the right endgame points for 77% of alliances if a failed climb counts as a park. In total its endgame points are 7.6% too high.
- Two scouts on the same robot at `2025pncmp` (317 cases) have the same teleop coral in 36% of cases, and within one coral in 65%.
## Credit and licence
| File | Team | Link | Licence or permission |
|---|---|---|---|
| all files with `wildstang` in the name | FRC 111 WildStang | [2025_scouting_data](https://github.com/wildstang/2025_scouting_data) | MIT, Copyright (c) 2025 WildStang Robotics Program |
| `scouting_195.csv` | FRC 195 CyberKnights | [team page](https://team195.com/scouting), copied from an example file in [Viper](https://github.com/FRCTeam1073-TheForceTeam/viper) of FRC 1073 The Force Team | Viper is MIT, Copyright (c) 2020 FIRST Robotics Team 1073 - The Force Team. Team 195 publishes its data for other teams to load, without a licence of its own |
| `scouting_spartronics.csv`, `pit_spartronics.csv` | FRC 4915 Spartronics, with FRC 2412 Robototes and FRC 4512 Otter Chaos | [Scouting-Data-2025](https://github.com/Spartronics4915/Scouting-Data-2025) | no formal licence. The page tells other teams how to download and view the files |
| `pit_1676.csv` | FRC 1676 The Pascack PI-oneers, filled in by many teams | [forum thread](https://www.chiefdelphi.com/t/499263) | no formal licence. The team wrote: "Feel free to use for yourself, and spread the word to others" |

- **WildStang files:** if you copy them or a large part of them, you must keep the copyright line and the licence text. Both are in [wildstang111-2025.txt](../../docs/licenses/wildstang111-2025.txt).
- **Official detail in the WildStang files:** `official_breakdowns_wildstang.csv` and `reef_branches_wildstang.csv` are results published by FIRST through [The Blue Alliance](https://www.thebluealliance.com). Credit both.
- **Team 195 file:** keep the copyright line and licence text of Viper, which are in [viper1073.txt](../../docs/licenses/viper1073.txt), and credit Team 195.
- **Spartronics and 1676 files:** credit the teams, all three for Spartronics. Ask them before you use the data for anything other than FRC and learning.
- **Changes made here:** the teams' files were turned into tables with clear column names. Codes became words, `alliance` and `station` were added where they were missing, and totals were calculated. Scouts' names or numbers, comments, photo links and times of entry were left out.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
