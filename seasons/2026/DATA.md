# 2026 REBUILT: the data

The match scouting covers five events and 4,819 forms. FRC 3128 scouted the Curie Division at the Championship, FRC 195 scouted a New England district event, and FRC 997 scouted three events in the Pacific Northwest. FRC 4061 and FRC 4089 also scouted the Pacific Northwest District Championship, so three crews watched the same robots there. The official results cover 13 events, including all five of those. The rules, points and field shapes are in [season.json](season.json).

## Files
| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_3128.csv` | one scout's form for one robot in one qualification match | 749 | FRC 3128 |
| `auto_paths_3128.csv` | one point on a drawn auto path | 18,502 (682 paths) | FRC 3128 |
| `pit_3128.csv` | one team | 73 | FRC 3128 |
| `scouting_4089.csv` | one scout's report for one robot in one qualification match | 1,877 | FRC 4089 |
| `scouting_997.csv` | one scout's form for one robot in one qualification match | 1,293 | FRC 997 |
| `scouting_4061.csv` | one robot in one qualification match | 500 | FRC 4061 |
| `scouting_195.csv` | one robot in one qualification match | 400 | FRC 195 |
| `pit_1676.csv` | one team at the Championship | 229 | FRC 1676 and many other teams |
| `pit_pnw.csv` | one team, as seen by one pit crew | 197 | FRC 997, 4061, 4089 and 4488 |
| `matches.csv` | one alliance in one match | 3,022 | official results |
| `teams.csv` | one team at one event | 779 | official results |
| `season_matches.csv` | one match, anywhere in the world | 18,261 | official results |
| `season_teams.csv` | one team's whole season | 3,666 | official results |
| `events.csv` | one event | 212 | official results |
| `epa_history.csv` | one team after one match | 9,107 | official results |
| `ten_seasons.csv` | one season, 2016 to 2026 | 10 | counted from the official files of every season |
| `team_seasons.csv` | one team in one year | 540 | the official files of every season |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2026orsal` | Oregon State Fair, Pacific Northwest | 1 | 997, 68 matches |
| `2026mawne` | Western New England | 2 | 195, 71 matches |
| `2026orore` | Clackamas Academy, Pacific Northwest | 4 | 997, 65 matches |
| `2026pncmp` | Pacific Northwest District Championship | 6 | 4061, 84 matches; 4089, 87 matches; 997, 92 matches |
| `2026cur` | Curie Division, Championship | 8 | 3128, 124 matches |
| `2026arc`, `2026dal`, `2026gal`, `2026hop`, `2026joh`, `2026mil`, `2026new` | the other seven Championship divisions | 8 | pit data only |
| `2026cmptx` | Einstein, Championship finals | 8 | not scouted |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded", never zero. Yes/no columns are 1 and 0. Lists in one cell are joined by `|`. Scouts have codes such as `S01`, and each file has its own numbering (column `scouter`, only in the files of 3128 and 997).

## Scouting files
These columns are the same in all five match files: `event`, `match` (`qm12`), `match_number` (12), `alliance` (`red`, `blue`), `station` (1 to 3, the official order) and `team`.

### scouting_3128.csv
One form per robot in Curie, filled in with the team's own app. Scouts guess the number of balls shot, mostly in steps of 5 or 10. It covers 739 of the 744 robot-matches. Ten robots were scouted twice.

| Column | Meaning | Values |
|---|---|---|
| `auto_shots`, `tele_shots`; `auto_feeds`, `tele_feeds` | fuel shot at the hub, hit or miss; fuel passed or pushed to its own zone | balls |
| `auto_accuracy`, `tele_accuracy` | share that went in, estimated by the scout | 0 to 1 |
| `auto_fuel_scored_est`, `tele_fuel_scored_est` | shots x accuracy, calculated. Empty when shots have no accuracy | balls |
| `auto_climb`, `endgame_climb` | climbed in auto; level at the end. Nobody was recorded at L2 or L3 | 0, 1; `none`, `L1` |
| `auto_start_x_m`, `auto_start_y_m` | first point of the drawn auto path | metres on the field |
| `auto_line_times`, `auto_line_type` | seconds left in auto each time the robot crossed a line (139 rows); which line (13 rows) | such as `20\|9`; `center_line`, `alliance_zone` |
| `defending_seconds`, `defended_seconds`, `out_of_action_seconds` | time it defended; time it was defended; time it could not play (stuck, dead or broken). About 140 means the whole of teleop | seconds |
| `crosses_bump`, `crosses_trench` | drove over the bump; drove through the trench | 0, 1 |

### auto_paths_3128.csv
Scouts drew the auto path of each robot on a picture of the field. The points were turned into metres and thinned out. `scouter` is the same code as above. To see all paths from the blue side, turn the red ones: `x = 16.541 - x`, `y = 8.069 - y`. The path does not show where the robot shot.

| Column | Meaning | Values |
|---|---|---|
| `point` | order along the path. This is not a time | from 1 |
| `x_m`, `y_m` | place on the field. The blue wall is `x_m` = 0 | metres |

### pit_3128.csv
What Curie teams told the pit scouts about their robots. The values are claims, not measurements.

| Column | Meaning | Values |
|---|---|---|
| `drivetrain`, `drive_motors` | kind of drive; drive motors | `swerve`, `tank`; `kraken`, `neo`, `vortex`, `falcon` |
| `weight_lb`, `batteries`, `driver_experience` | weight; number of batteries; experience of the driver. The form gives no unit, probably years | pounds; count; 0 to 21 |
| `shooter` | turret, or number of fixed barrels | `turret`, `double_turret`, `single`, `double`, `triple`, `quad`, `other` |
| `hopper_capacity`, `balls_per_second` | fuel it can hold; shooting speed | balls; balls per second |
| `feeds_from` | the farthest place it can pass from | `center_line`, `far_neutral_zone`, `opponent_alliance_zone` |
| `auto_align`, `crosses_bump`, `crosses_trench`, `intake_ground`, `intake_outpost`, `intake_depot` | lines up with the hub by itself; what it can cross; where it can pick up fuel | 0, 1 |
| `climbs_auto_l1`, `climb_max` | can climb in auto; highest level | 0, 1; `none`, `L1`, `L3` |

### scouting_4089.csv
Reports from Lovat, a scouting app by FRC 8033. Most robots have several reports for the same match: 444 of 522 robot-matches have three or more. **Average the reports of a robot before you add up an alliance.**

| Column | Meaning | Values |
|---|---|---|
| `report`; `auto_fuel`, `tele_fuel` | number of the report for this robot and match, not a scout code; fuel as counted by the app | 1 to 6; balls |
| `scoring_volleys`, `outpost_intakes` | bursts of shooting; times it took fuel from the outpost | count |
| `accuracy_level` | accuracy in steps. The app reads them as 25, 55, 65, 75, 85 and 95%. 0 can also mean "not chosen" | 0 to 5 |
| `auto_climb`, `endgame_climb` | climb in auto; climb at the end | `none`, `failed`, `success`; `none`, `failed`, `L1`, `L2`, `L3` |
| `fuel_fed`, `feeds`, `feeding_seconds` | fuel passed; bursts of passing; time spent | balls; count; seconds |
| `contact_defense_seconds`, `camping_defense_seconds` | defending by contact; defending by standing in the way | seconds |
| `defense_effectiveness`, `driver_ability` | how well it defended (2 is the default); grade for the driver | 0 to 4; 1 to 5 |
| `roles`, `feeding_style` | what it did in the match; how it passed. Both can be lists | `cycling`, `scoring`, `feeding`, `defending`, `immobile`; `continuous`, `stop_to_shoot`, `dump` |
| `shoots_on_move`, `disrupts` | shot while driving; got in the way of opponents | 0, 1 |
| `beached` | got stuck | `none`, `on_fuel`, `on_bump`, `both` |
| `intake`, `field_traversal` | where it picked up; how it crossed to the middle | `ground`, `outpost`, `both`, `none`; `trench`, `bump`, `both`, `none` |

### scouting_997.csv
One crew at three events in March and April. The team shared its spreadsheet. Two rows are for teams that did not play in that match.

| Column | Meaning | Values |
|---|---|---|
| `team_matches_schedule`, `no_show` | 1 if the team really played that match; robot was not there | 0, 1 |
| `auto_fuel`, `tele_fuel`, `accuracy_pct` | fuel counted; accuracy, judged by the scout | balls; percent |
| `auto_climb`, `endgame_climb` | climb in auto; level at the end | 0, 1; `none`, `L1`, `L2`, `L3` |
| `under_trench`, `over_bump`, `played_defense`, `died`, `tipped` | what it did in the match: drove under the trench, drove over the bump, defended, stopped working, fell over | 0, 1 |

### scouting_4061.csv
One row per robot at the Pacific Northwest District Championship. The team shared its spreadsheet.

| Column | Meaning | Values |
|---|---|---|
| `fully_scouted` | 0 for the 12 rows with gaps | 0, 1 |
| `auto_fuel`, `tele_fuel`, `auto_neutral_entries` | fuel counted; trips into the neutral zone in auto | balls; count |
| `auto_climb`, `endgame_climb` | climb in auto; level at the end | 0, 1; `none`, `L1`, `L2`, `L3` |
| `stealing_grade` | how well it stole fuel from the opponent. 0 is not at all | 0 to 9 |
| `yellow_card`, `dead_robot`, `defense_only` | got a yellow card; stopped working; did nothing but defend | 0, 1 |
| `broken_subsystem` | what broke | `intake`, `shooter`, `drivebase`, `camera`, `hopper`, `radio`, `feeder` |
| `defense_tactics` | words found in the scouts' short answers. Can be a list. Empty does not prove that there was no defence | `stealing`, `ramming`, `blocking`, `starvation`, `pushing`, `passing`, `herding` |

### scouting_195.csv
One row per robot at `2026mawne`. The source file does not name its event. The event was found by comparing the line-ups, and every row fits. The trip, shuttle, plow and pickup columns have no written definition, so their meaning here is read from their names.

| Column | Meaning | Values |
|---|---|---|
| `no_show`, `start_position` | robot was not there (its counts are empty); starting place | 0, 1; `left`, `left_center`, `center`, `right_center`, `right` |
| `auto_fuel`, `tele_fuel`; `auto_neutral_trips`, `tele_neutral_trips` | fuel counted; trips to the neutral zone | balls; count |
| `neutral_shuttles`, `opponent_zone_shuttles`, `neutral_plows` | runs that passed fuel from that zone; runs that pushed fuel | count |
| `opponent_zone_pickups`, `alliance_zone_pickups` | times it picked up fuel in that zone | count |
| `auto_climb`, `endgame_climb` | climb in auto; climb at the end | `none`, `failed`, `success`; `none`, `failed`, `L1`, `L2` |
| `auto_climb_position`, `climb_position`, `climb_seconds` | place on the tower; time for the climb. Only 31 rows have a time | `outer_left`, `left`, `center`, `right`, `outer_right`; seconds |
| `subsystem_broke`, `broke_down`, `beached`, `played_defense`, `was_defended` | a part broke; the robot broke down; it got stuck; it defended; it was defended | 0, 1 |

### pit_1676.csv
A shared table about Championship robots, filled in before the event by many teams. Many cells are empty.

| Column | Meaning | Values |
|---|---|---|
| `fields_filled`, `drivetrain` | how many answers this team has, use it as a filter; kind of drive | 1 to 23; `cots_swerve` (bought), `custom_swerve`, `mecanum` |
| `weight_lb`, `bumper_weight_lb`, `height_in`, `width_with_bumpers_in`, `length_with_bumpers_in` | weight of the robot without bumpers and of the bumpers; size | pounds; inches |
| `intake`, `hopper`, `indexer`, `hood` | kind of intake; how the hopper extends; how fuel is moved to the shooter; shooter hood | words |
| `hopper_capacity_min`, `hopper_capacity_max`, `bps_band` | a range for the fuel it holds (100 without a maximum means over 100); shooting speed | balls; balls per second, such as `10-15` |
| `shooter` | kind of shooter. A drum is one wide shooter, two to five balls wide | `turret`, `double_turret`, `single`, `double_independent`, `drum_3_wide` and others |
| `obstacles` | what it can cross. The last value means it needs the bump when its hopper is full | `both`, `bump`, `trench`, `trench_only_when_not_full` |
| `fuel_source`, `scoring_range`, `passing` | where it picks up; where it scores from; where it passes from | words |
| `neutral_auto_sweeps`, `neutral_auto_start`, `neutral_auto_side` | auto through the middle: number of trips, way out, side. Left is the depot side for the drivers | 1 to 3; words |
| `alliance_auto_start`, `alliance_auto_depot`, `alliance_auto_outpost`, `auto_climb`, `endgame_climb` | auto in its own zone: start, uses the depot, uses the outpost; what it can climb | words; 0, 1; `none`, `L1`, `L3` |

### pit_pnw.csv
Four crews asked the same 50 teams at `2026pncmp`, so you can compare their answers.

| Column | Meaning | Values |
|---|---|---|
| `pit_source`, `hopper_capacity`, `balls_per_second` | the crew that asked; fuel it can hold; shooting speed | 997, 4061, 4089, 4488; balls; balls per second |
| `shooter` | kind of shooter | `turret`, `double_turret`, `fixed_1_wide` to `fixed_4_wide`, `drum` |
| `field_traversal`, `drivetrain` | what it can cross; kind of drive | `both`, `bump`, `trench`; `swerve` |
| `weight_lb`, `code_language`, `climb_max`, `passes_from` | only from 4061 | pounds; words |
| `preferred_role`, `has_defended_before` | only from 4488 | `scoring`, `defense`, `shuttle`; 0, 1 |

## Official files
`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md). These columns exist only in 2026. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match. Only fuel that counted is included, not fuel shot into a hub that was off.

| Column | Meaning | Worth |
|---|---|---|
| `auto_fuel`, `transition_fuel` | fuel in auto; fuel in the first 10 seconds of teleop | 1 point each |
| `first_shift_fuel`, `second_shift_fuel` | fuel in the first and in the second shift in which this alliance's hub was on (shift 1 or 2, then shift 3 or 4) | 1 point each |
| `endgame_fuel` | fuel in the last 30 seconds | 1 point each |
| `auto_tower` | points for climbing in auto | already points: 15 per robot, at most two robots |
| `endgame_tower` | points for climbing at the end | already points: level 1 is 10, level 2 is 20, level 3 is 30 per robot |

The three bonus columns are used only in qualification matches. Each one is worth 1 ranking point:

| Column | Bonus | District events and regionals | District championships | Championship |
|---|---|---|---|---|
| `rp1` | Energized, all fuel that counted | 100 | 240 | 360 |
| `rp2` | Supercharged, all fuel that counted | 360 | 360 | 500 |
| `rp3` | Traversal, all tower points | 50 | 50 | 50 |

A win is worth 3 ranking points and a tie 1. Two small files compare years. `ten_seasons.csv` has the number of `teams`, `countries`, `rookies`, `events` and `matches`, the quartiles of qualification scores (`qual_score_q1`, `qual_score_median`, `qual_score_q3`) and `close_matches`, the share of matches won by at most 10% of the winning score. `team_seasons.csv` has `norm_epa` for 60 strong teams that played in all nine seasons with EPA. 2024 is missing because it has no EPA.

## Watch out
- Two rows of `matches.csv` have a score of 0 and empty score parts: `2026dal` sf13m1 blue and `2026mawne` sf11m1 blue. Leave them out of averages.
- `rp1`, `rp2` and `rp3` are always 0 in playoff matches. Use only `level` = `qm` for bonus rates, and do not compare them between event levels, because the fuel limits went up.
- Some matches ran a few seconds too long because of a timer fault. Newton was hit hardest.
- The draft order (`pick`) is filled in only for `2026arc` and `2026hop`. Championship alliances have four teams, so `pick` goes up to 3. In `events.csv`, Einstein lists 593 teams, but only 24 of them are in `teams.csv` for that event.
- 3128: use shots x accuracy, not shots. 17 cells have shots but no accuracy, so the estimate is empty there. One defending time is 163 seconds, longer than teleop. Auto paths are drawn by hand. Expect errors of 0.2 to 0.3 m, and some paths that are far off.
- 997: keep only `team_matches_schedule` = 1. Average double forms: 23 robot-matches have more than one, and `2026orore` qm40 has 12 rows. One accuracy is 198%, and one robot has 600 teleop fuel (2046 in `2026pncmp` qm38).
- 4089: do not multiply fuel by accuracy, here or in 997. The counts are already close to the real score. Some counts are far too high, up to 676 fuel and 312 volleys in one report. The middle value of the reports is safer than the average for such robots.
- 4061: keep only `fully_scouted` = 1. Two values of `auto_neutral_entries` (9 and 20) and one `stealing_grade` (11) are impossible.
- 1676: 80 of 229 teams have only one or two answers. Hopper and Newton teams make up more than half of the table, so it is not a fair sample. `pit_pnw`: 448 and 995 were not at the event and are typing mistakes. Some weights include battery and bumpers, up to 155 lb.

## How close is the scouting to the real scores?
The table uses only alliances with all three robots scouted and compares them with the official score without fouls. Several forms for one robot are averaged. 100% means that the totals agree. A correlation of 1 would be perfect. "Typical miss" is in points per alliance and match: half of the alliances are closer than that.

| Team, event | Alliances | Auto points | All points | Correlation | Typical miss | Average real score |
|---|---|---|---|---|---|---|
| 3128, `2026cur` | 229 | 82% | 92% | 0.89 | 40 | 404 |
| 4089, `2026pncmp` | 174 | 81% | 96% | 0.91 | 38 | 331 |
| 997, `2026pncmp` | 171 | 84% | 88% | 0.83 | 57 | 333 |
| 997, `2026orsal` | 98 | 82% | 101% | 0.86 | 23 | 130 |
| 997, `2026orore` | 107 | 78% | 81% | 0.85 | 39 | 204 |
| 4061, `2026pncmp` | 158 | 63% | 72% | 0.93 | 86 | 327 |
| 195, `2026mawne` | 128 | 68% | 93% | 0.92 | 19 | 130 |

- Every crew counts too little fuel in auto. Official fuel also includes balls thrown by human players, and scouts count robots. 4061 counts far too low, but puts the alliances in the best order. Use it to compare robots, not for totals.
- Three crews, same robot, same match, teleop fuel: 4061 and 4089 correlate at 0.88, 997 and 4061 at 0.81, 997 and 4089 at 0.77.
- 4089: when three or more scouts watch one robot, their fuel counts typically spread by 39% of the average (standard deviation). Two scouts give the same driver grade in 45% of cases, and are at most one step apart in 90%.
- The scouted climb points at the end are exactly right for most alliances: 3128 238 of 243, 997 359 of 376, 4061 154 of 158, 4089 168 of 174 and 195 122 of 128. Most alliances did not climb at all, so this mainly shows few false climbs.
- The official file is consistent. Fuel, tower points and fouls add up to the score in all 3,020 rows that have score parts, and the bonus columns follow the limits above in all 2,626 qualification rows.

## Credit and licence
| File | Team | Link | Licence or permission |
|---|---|---|---|
| `scouting_3128.csv`, `auto_paths_3128.csv`, `pit_3128.csv` | FRC 3128 The Aluminum Narwhals | [forum thread](https://www.chiefdelphi.com/t/521175) | the team attached the data to its public post. No formal licence |
| `scouting_4061.csv` | FRC 4061 SciBorgs | [forum thread](https://www.chiefdelphi.com/t/518237) | "Feel free to make a copy of it". No formal licence |
| `scouting_997.csv`, `scouting_4089.csv`, `pit_pnw.csv` | FRC 997 Spartan Robotics, FRC 4089 Stealth Robotics; the pit file also FRC 4061 and FRC 4488 Shockwave | [same thread](https://www.chiefdelphi.com/t/518237) | on the shared list of a scouting alliance, which invites readers to make copies. No formal licence |
| `scouting_195.csv` | FRC 195 CyberKnights | an example file in [Viper](https://github.com/FRCTeam1073-TheForceTeam/viper) by FRC 1073 The Force Team | MIT, the licence of Viper, Copyright (c) 2020 FIRST Robotics Team 1073 - The Force Team |
| `pit_1676.csv` | FRC 1676 The Pascack PI-oneers, filled in by many teams | [forum thread](https://www.chiefdelphi.com/t/519278) | the thread invites everyone to use it. No formal licence |

- **Files without a formal licence:** name the team when you use them. Ask the team before you use the data for anything other than FRC and learning.
- **The 195 file:** if you copy it or a large part of it, you must keep the copyright line and the licence text. Both are in [viper1073.txt](../../docs/licenses/viper1073.txt). Please name FRC 195 too, because its scouts collected the data.
- **Changes made here:** the teams' files were turned into tables, and codes became words. Names became codes. Comments and photo links were left out. Official line-ups were used to add `alliance` and `station`.
- **Official files:** scores and ratings come from [Statbotics](https://www.statbotics.io) and [The Blue Alliance](https://www.thebluealliance.com). Please credit both. More is in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
