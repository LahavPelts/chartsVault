# 2023 CHARGED UP: the data

Four teams scouted nine events, and the files hold 4,321 scouting rows, mostly one row per robot per match. FRC 111 WildStang covered 1,820 robot-matches at two regionals and in the Archimedes Division at the Championship. FRC 5654 Phoenix filled in 1,335 rows at four events in Israel, FRC 180 S.P.A.M. scouted 768 robot-matches in the Curie Division, and FRC 3176 Purple Precision filled in 398 sheets at one district event in Indiana. The rules, points and field shapes are in [season.json](season.json).

## Files
| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_wildstang.csv` | one robot in one qualification match | 1,820 | FRC 111 |
| `cycles_wildstang.csv` | one game piece placed or dropped by one robot | 4,212 | FRC 111 |
| `pit_wildstang.csv` | one team at one event | 177 | FRC 111 |
| `grid_nodes_wildstang.csv` | one node that held a piece (official, not scouted) | 10,180 | official results, kept by FRC 111 |
| `scouting_phoenix5654.csv` | one robot in one match | 1,335 | FRC 5654 |
| `pit_phoenix5654.csv` | one team | 53 | FRC 5654 |
| `scouting_3176.csv` | one scout's sheet for one robot in one match | 398 | FRC 3176 |
| `cycles_3176.csv` | one click on the picture of the grid | 1,039 | FRC 3176 |
| `scouting_spam180.csv` | one robot in one qualification match | 768 | FRC 180 |
| `matches.csv` | one alliance in one match | 3,562 | official results |
| `teams.csv` | one team at one event | 914 | official results |
| `season_matches.csv` | one match, anywhere in the world | 16,316 | official results |
| `season_teams.csv` | one team's whole season | 3,284 | official results |
| `events.csv` | one event | 184 | official results |
| `epa_history.csv` | one team after one match | 36,062 | official results |

The events in `matches.csv` and `teams.csv`:

- **Scouted by 111:** `2023ilch` Midwest Regional (week 2, 510 robot-matches), `2023wila` Seven Rivers Regional (week 5, 536), `2023arc` Archimedes Division (week 8, 774).
- **Scouted by 5654:** Israel District Events 1, 3 and 4, `2023isde1` (week 1, 299 rows), `2023isde3` (week 2, 411) and `2023isde4` (week 3, 140), and the Israel District Championship `2023iscmp` (week 4, 485).
- **Scouted by 3176 and 180:** `2023inmis` Mishawaka, Indiana (week 1, 398 sheets) and `2023cur` Curie Division (week 8, 768 robot-matches).
- **Not scouted:** the other Championship divisions `2023dal`, `2023gal`, `2023hop`, `2023joh`, `2023mil`, `2023new`, and the finals on Einstein, `2023cmptx`.

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded", never zero. Yes/no columns are 1 and 0. Scouts are `S01`, `S02` and so on, and the numbers start again in each team's files.

## Scouting files
These columns mean the same in every scouting file, so the tables below leave them out: `event`, `match`, `match_number`, `team`, `alliance` (`red`, `blue`), `station` (1 to 3, position in the official line-up) and `scouter`. "Low" is the bottom row, "mid" the middle row and "high" the top row. `auto_` columns are for autonomous and `tele_` columns for teleop. These columns are also shared:

| Column | Meaning | Values |
|---|---|---|
| `mobility` | left the community in auto | 0, 1 |
| `auto_charge`, `endgame` | result in auto and at the end. 111 and 3176 write `not_attempted` or `failed`, 5654 and 180 write `none`. Only 5654 uses `tipped`. `parked` is for the endgame only | `not_attempted`, `failed`, `none`, `parked`, `docked`, `engaged`, `tipped` |
| `auto_pieces`, `tele_pieces`, `auto_piece_points`, `tele_piece_points` | calculated: all pieces scored in low, mid and high, and their official points without links. 3176 has no points columns | count, points |
| `team_matches_schedule` | 1 if the team really played that match. Only 5654 and 3176. For 3176 the station must fit too | 0, 1 |
| `drivetrain` | type of drive, in the pit files | `swerve`, `tank`, `mecanum`, `other` |

### scouting_wildstang.csv
The team's scouts filled it in with their own app, WildRank. It is raw data: the team did not correct it. The form changed between events, so some columns are filled at only one or two of them.

| Column | Meaning | Values |
|---|---|---|
| `scout_unsure`, `tipped`, `broke_down`, `lost_comms` | the scout ticked "unsure"; robot trouble. `lost_comms` is `2023ilch` only | 0, 1 |
| `auto_preload`, `auto_start` | piece held at the start (`2023ilch` only); starting place (`2023arc` only) | `cone`, `cube`, `none`; `loading_zone`, `charge_station`, `bump_side` |
| `auto_low`, `tele_low`, `auto_low_cones`, `auto_low_cubes`, `tele_low_cones`, `tele_low_cubes` | pieces scored in the bottom row. The split into cones and cubes is missing at `2023arc`. It is already inside `auto_low` and `tele_low`, so do not add it again | count |
| `auto_mid_cones`, `auto_mid_cubes`, `auto_high_cones`, `auto_high_cubes`, `tele_mid_cones`, `tele_mid_cubes`, `tele_high_cones`, `tele_high_cubes` | pieces scored in the middle and top rows | count |
| `auto_floor`, `tele_floor` | entered as "Floor". `2023ilch` only. Most of them count as bottom-row pieces in the official results, so `auto_pieces` and `tele_pieces` include them | count |
| `auto_thrown`, `tele_thrown`, `tele_bump_in` | entered as "Thrown" (`2023wila` only); a count the team does not explain (`2023arc` only). Not in the totals | count |
| `auto_dropped`, `tele_dropped`, `auto_missed_intakes` | dropped pieces; failed pickups in auto (`2023arc` only) | count |
| `offense_seconds`, `defense_seconds`, `offense_percent`, `defense_percent` | time spent scoring and defending: seconds at `2023ilch`, share of the match at `2023wila` | 0 to 135, steps of 5; 0 to 100, steps of 20 |
| `alliance_rank`, `note_scouter`, `robots_attempting_charge` | the order of the three partners, and the lead scout who made it; robots of the alliance that tried the charge station (`2023ilch` only) | 1 (best) to 3; scout code; 0 to 3 |
| `official_mobility`, `official_auto_charge`, `official_endgame` | what the referees gave this robot, for checking the scouts | 0, 1; `none`, `parked`, `docked`, `engaged` |

### cycles_wildstang.csv
The same matches at `2023ilch` and `2023wila`, split into single pieces in the order the scout entered them. There are no times. The sums match `scouting_wildstang.csv` exactly.

| Column | Meaning | Values |
|---|---|---|
| `phase`, `cycle` | part of the match, and order inside it. `cycle` is not a time | `auto`, `teleop`; 1 to 11 |
| `piece`, `dropped` | kind of piece; whether it was dropped (`2023ilch` only) | `cone`, `cube`; 0, 1 |
| `source` | where the robot got it. `2023ilch` teleop only | `substation`, `loading_zone`, `open_field`, `community` |
| `row` | where it went | `low`, `mid`, `high`, `floor`, `thrown` |

### grid_nodes_wildstang.csv
Official results, not scouting. It lists every node that held a piece, in qualification and playoff matches of the three WildStang events. Nodes that are not listed stayed empty. Columns are counted from left to right when you face the grid from the field. So blue column 1 is at y = 0.51 m and red column 1 is at y = 4.98 m. Use `y_m` to draw both alliances on one field.

| Column | Meaning | Values |
|---|---|---|
| `row`, `column`, `y_m` | the node, and its position across the field as in [season.json](season.json). Columns 4 to 6 are the co-op grid | `low`, `mid`, `high`; 1 to 9; metres |
| `auto_piece`, `final_piece` | piece in the node at the end of auto and at the end of the match | `cone`, `cube`, empty |

### pit_wildstang.csv
What teams told the pit scouts. The form was different at each event.

| Column | Meaning | Values |
|---|---|---|
| `weight_lb`, `longest_side_in`, `shortest_side_in` | weight without battery and bumpers, and size | pounds, inches |
| `drivetrain`, `drive_motor_count`, `drive_motor_type` | type of drive and its motors. No motor type at `2023ilch` | `swerve`, `tank`, `mecanum`, `other`; count; `falcon`, `neo`, `other` |
| `wheel_type`, `swerve_type`, `swerve_gear_ratio` | the first only at `2023ilch`, the others only at `2023arc` | `rev`, `other`; `sds`, `rev`, `custom`; `l1`, `l2`, `l3`, `custom` |
| `handles_cones`, `handles_cubes`, `handles_tipped_cones`, `scores_cone_low` to `scores_cube_high` (6 columns) | pieces it can handle, and rows it says it can reach with each piece. Not at `2023arc`. Tipped cones only at `2023wila` | 0, 1 |
| `auto_from_*`, `auto_cones_from_*`, `auto_cubes_from_*` (9 columns) | has an auto from this starting place, and the pieces it says it scores there. `2023ilch` only | 0, 1; count |
| `preferred_cone_pickup`, `preferred_cube_pickup`, `can_supercharge_*` (4 columns) | favourite pickup place; can add a second piece to a node of this row and kind. `2023arc` only | `floor`, `single_substation`, `double_substation`, `none`; 0, 1 |
| `auto_mobility_and_engage_from_*`, `auto_pieces_with_engage_from_*`, `auto_pieces_no_engage_from_*` (9 columns) | can leave and engage in auto, and auto pieces with and without an engage. `2023arc` only | 0, 1; count |

### scouting_phoenix5654.csv
The team's sheets for four events in Israel, translated from Hebrew. It includes some playoff matches. Not every robot was scouted at `2023isde4`.

| Column | Meaning | Values |
|---|---|---|
| `auto_low_cubes` to `tele_high_cubes` (12 columns), `links_scored` | pieces by phase, row and kind; links finished by this robot (`2023isde1` only) | count |
| `endgame_start_seconds_left` | when the robot went to the charge station. The sheet only says "parking start time". It is read here as seconds left | seconds |
| `defense_rating` | how well it defended | `did_not_defend`, `defended_unsuccessfully`, `disrupted_opponent`, `defended_and_harassed`, `stopped_opponent_scoring`, `gave_alliance_advantage` |
| `defense_type` | how and where it defended. Several values are joined by `\|` | `near_driver_stations`, `far_from_driver_stations`, `soft`, `aggressive`, `man_to_man` |
| `role` | job in the match, joined by `\|` | `scorer`, `defender`, `roaming`, `feeder`, `not_working`, `no_show`, `tipped` |
| `tags` | the scout's opinion, joined by `\|` | `good_driver`, `bad_driver`, `handles_defense_well`, `handles_defense_badly`, `good_intake`, `bad_intake`, `good_pick`, `bad_pick`, `collects_from_shelf` (double substation), `collects_from_chute` (single substation), `swerve`, `fast`, `unstable`, `commits_fouls`, `hinders_own_alliance` |

### pit_phoenix5654.csv
Robot facts for teams in the Israel district.

| Column | Meaning | Values |
|---|---|---|
| `wheelbase_cm`, `width_with_bumpers_cm` | robot size. The sheet gives no unit, and the numbers fit centimetres | cm |
| `picks_up_*` (7 columns), `scores_*` (6 columns) | can pick up this piece from this place; can score this piece in this row | 0, 1 |

### scouting_3176.csv
Sheets from tablets at Mishawaka. Several scouts often watched the same robot, so one robot can have up to three rows for one match.

| Column | Meaning | Values |
|---|---|---|
| `start_box`, `start_x_m`, `start_y_m` | box clicked on a 12 by 6 picture of the field, and the centre of that box. A box is about 1.4 m wide | number, metres |
| `crossed_cable`, `crossed_charge_station` | how it left the community in auto | 0, 1 |
| `auto_low_cones` to `tele_high_cubes` (12 columns) | pieces by phase, row and kind | count |
| `timed_cycles`, `fed_others`, `was_fed`, `docking_seconds`, `robots_docked` | times recorded with the cycle timer; gave pieces to partners; got pieces from partners; time to dock; robots on the station | count; count; 0, 1; seconds; 0 to 3 |
| `was_defended`, `defended_by_team`, `swerve`, `died`, `tippy`, `dropped_cones`, `good_partner` | was defended, and by which team; swerve drive; stopped working; nearly tipped; dropped more than two cones; would be a good partner | 0, 1; team number; 0, 1 |
| `smart_placement`, `links_scored`, `floor_pickup` | placed pieces to build links; links finished; what it picked up from the floor | 0, 1; count; `none`, `cones`, `cubes`, `both` |
| `driver_skill`, `defense_rating`, `speed_rating` | the scout's opinion | `not_effective`, `average`, `very_effective`; `none`, `below_average`, `average`, `good`, `excellent`; 1 (slow) to 5 (fast) |

### cycles_3176.csv
One row for every node a scout clicked on the picture of the grid.

| Column | Meaning | Values |
|---|---|---|
| `phase`, `cycle`, `piece` | part of the match, and order inside it; kind of piece | `auto`, `teleop`; 1 to 7; `cone`, `cube` |
| `grid_box`, `row`, `column`, `y_m` | the clicked box, and its node, counted as in `grid_nodes_wildstang.csv` | number; `low`, `mid`, `high`; 1 to 9; metres |
| `cycle_seconds` | time since the previous score. Known for 168 clicks, with a median of 20 s | seconds |

### scouting_spam180.csv
The team's sheet for the Curie Division. The team corrected part of it during the event with the official scores.

| Column | Meaning | Values |
|---|---|---|
| `start_position` | starting place, counted from one side of the field. The sheet does not say which side | 1 to 3 |
| `auto_low`, `auto_mid`, `auto_high`, `tele_low`, `tele_mid`, `tele_high` | pieces by row. Cones and cubes were not separated | count |
| `defense_manoeuvres`, `fouls`, `tech_fouls` | defensive actions, and fouls the scout saw this robot get | count |

## Official files
`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

These columns exist only in 2023. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `auto_charge_points` | charge station **and** leaving the community in auto | already points: 8 docked or 12 engaged (one robot), plus 3 per robot that left |
| `auto_pieces`, `auto_grid_points` | pieces scored in auto, and the points for them | 3 low, 4 mid, 6 high; already points |
| `teleop_pieces`, `teleop_grid_points` | pieces scored in teleop, and the points for them. The points include supercharged nodes (3 each) but not links | 2 low, 3 mid, 5 high; already points |
| `bottom_pieces`, `middle_pieces`, `top_pieces`, `cubes`, `cones` | filled nodes at the end by row, and the same pieces by kind. Auto and teleop together | see the two lines above |
| `links` | three neighbouring filled nodes in one row | 5 points per link |
| `endgame_charge_points` | charge station **and** parking at the end, always the same as `endgame` | already points: parked 2, docked 6, engaged 10 per robot |

The parts add up like this: `auto` = `auto_charge_points` + `auto_grid_points`, and `teleop` = `teleop_grid_points` + 5 x `links`. The two bonus columns are only for qualification matches:

- `rp1` is the sustainability bonus: 5 links, or 4 if both alliances have at least 3 pieces in their co-op grid. At the Championship it was 6 links, or 5 with co-op.
- `rp2` is the activation bonus: at least 26 charge station points from auto and endgame together. Leaving the community and parking do not count.
- A win is worth 2 ranking points and a tie 1.

## Watch out
- `auto_charge_points` and `endgame_charge_points` include other points, so their sum does not test the 26-point bonus. Use `rp2`. To split `auto_charge_points`, take away 12, 8 or 0 so that 0, 3, 6 or 9 is left. Only one way fits.
- `endgame_charge_points` cannot always be split: 6 can be one docked robot or three parked ones.
- At the Championship `rp1` needed one more link and supercharged nodes were added. Do not compare it with earlier weeks. 180 alliances used 523 supercharged nodes. Piece counts leave the extra pieces out, so they stop at 27.
- `rp1` and `rp2` are always 0 in playoff matches. Use only `level` = `qm` for bonus rates.
- Two alliances at `2023inmis` have a score of 0 and no real score parts: sf4m1 red and sf5m1 blue. Drop them. The 0.5 in their piece columns means nothing.
- Einstein (`2023cmptx`) has no qualification matches and no ranks. Draft order (`pick` 1 and up) is filled in only for `2023iscmp`. Elsewhere only captains have a `pick` (0).
- If an auto piece was gone at the end, its auto points were taken away. In `grid_nodes_wildstang.csv` this is the case in 10 rows with an empty `final_piece`.
- An opponent's touch can make a robot count as engaged. Then the official result and the scouted one differ.
- WildStang: `2023ilch` had no "parked" choice. At `2023wila`, 70 robots that parked were entered as `not_attempted`.
- WildStang: `auto_charge` is empty in 45 rows at `2023arc`, and all auto columns in 4 of them. At `2023wila`, 4 robot-matches are missing.
- WildStang: 134 rows are marked `scout_unsure`. One robot has 8 auto pieces (2338 at `2023wila` qm35), which is surely a mistake.
- WildStang pit: in 7 rows the longest side is shorter than the shortest side. One of them is only 3 in.
- Phoenix: the 299 rows of `2023isde1` have no match number. They work for team averages, but cannot be joined to matches or checked against the official scores.
- Phoenix: keep only `team_matches_schedule` = 1 when you join. 15 robot-matches have more than one row, so average them first.
- Phoenix: a few values are impossible, such as 8 auto pieces or 14 links. 35 values of `endgame_start_seconds_left` are above 30, before the endgame begins.
- 3176: keep only `team_matches_schedule` = 1. In 34 rows the team or station is wrong, 2 rows have no team, and one says match `qm5656`. 77 robot-matches have two or three rows, so average them before you add up an alliance.
- 3176: 10 grid clicks and one start click are outside the picture and have no position. One cycle time of 507.9 s is a forgotten timer.
- S.P.A.M.: `2023cur` qm70 and qm99 are missing.
- Ratings such as `driver_skill`, `defense_rating` and `alliance_rank` are opinions with a different scale in each file. Do not compare them between teams' files.

## How close is the scouting to the real scores?
The table uses only alliances with all three robots scouted. A percentage is the scouted number of pieces divided by the official number. 100% means that they agree on average. "Average miss" is the number of pieces per alliance and match. If a robot has several rows for one match, they are averaged.

| Team, event | Alliances | All pieces | Low | Mid | High | Auto pieces | Average miss |
|---|---|---|---|---|---|---|---|
| 111, `2023ilch` | 170 | 90.5% | 82.3% | 94.0% | 95.7% | 96.4% | 1.3 |
| 111, `2023wila` | 176 | 98.7% | 97.0% | 93.9% | 102.0% | 106.3% | 0.9 |
| 111, `2023arc` | 258 | 98.4% | 99.1% | 97.0% | 98.9% | 104.2% | 1.3 |
| 5654, `2023isde3` | 115 | 93.6% | 89.6% | 96.5% | 95.6% | 100.0% | 1.0 |
| 5654, `2023isde4` | 28 | 94.7% | 90.1% | 97.1% | 96.7% | 105.3% | 1.1 |
| 5654, `2023iscmp` | 151 | 93.2% | 89.0% | 94.8% | 95.1% | 104.8% | 1.5 |
| 180, `2023cur` | 256 | 96.3% | 92.6% | 96.0% | 99.0% | 104.3% | 1.5 |
| 3176, `2023inmis` | 57 | 88.0% | 76.7% | 90.5% | 95.8% | 92.3% | 1.6 |

- Bottom-row pieces are missed most at most events.
- The Curie sheet was partly corrected with official scores, so its numbers look better than plain scouting would.
- For single robots, WildStang agrees with the referees on leaving the community in 83.5% (`2023ilch`), 88.1% (`2023wila`) and 83.1% (`2023arc`) of rows, on the auto charge station in 94.9%, 97.4% and 96.7%, and on the endgame in 90.2%, 77.6% and 88.5%. Here `failed` and `not_attempted` count as none, and at `2023ilch` parked does too.
- Two 3176 scouts on the same robot (76 pairs) have the same teleop count in 45% of cases, and are within one piece in 83%. They agree on the endgame in 72%.
- The official files agree with the rules. The parts add up for all 3,560 alliances that have them, and `rp2` fits the 26-point rule in all 3,066 qualification rows. The links and `rp1` fit the grid nodes of the three WildStang events.

## Credit and licence
| File | Team | Link | Licence or permission |
|---|---|---|---|
| the four `wildstang` files | FRC 111 WildStang | [2023_scouting_data](https://github.com/wildstang/2023_scouting_data) | MIT, Copyright (c) 2023 WildStang Robotics Program |
| `scouting_phoenix5654.csv`, `pit_phoenix5654.csv` | FRC 5654 Phoenix | [2023-scouting-system-public](https://github.com/Phoenix-5654/2023-scouting-system-public) | MIT, Copyright (c) 2022 Phoenix 5654 |
| `scouting_3176.csv`, `cycles_3176.csv` | FRC 3176 Purple Precision | [scout, folder Data_Analysis](https://github.com/Team3176/scout/tree/main/Data_Analysis) | MIT for this folder, Copyright (c) 2022 Team 3176 |
| `scouting_spam180.csv` | FRC 180 S.P.A.M. | [forum thread, post 13](https://www.chiefdelphi.com/t/426723/13) | no formal licence. The team posted the sheet "for those who need it" |

- **MIT files:** if you copy them or a large part of them, you must keep the copyright line and the licence text. They are in [wildstang111-2023.txt](../../docs/licenses/wildstang111-2023.txt), [phoenix5654-2023.txt](../../docs/licenses/phoenix5654-2023.txt) and [purple-precision3176-2023.txt](../../docs/licenses/purple-precision3176-2023.txt).
- **File from 180:** name the team. Ask the team first if you want to use the data for anything other than FRC and learning.
- **Grid nodes:** the results come from *FIRST* through [The Blue Alliance](https://www.thebluealliance.com). Please credit them too.
- **Changes made here:** the teams' files were turned into tables. Codes became words, Hebrew was translated, official results were added, and totals and points were calculated. Names of scouts became codes. Comments and photo links were left out.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
