# 2018 FIRST POWER UP: the data

The scouting covers two district events in Washington State and 857 forms, which give 807 clean robot-matches. FRC 4915 Spartronics scouted Mount Vernon in week 1 and Glacier Peak in week 4. A third file has robot averages that several Pacific Northwest teams put together before their district championship. The official results cover 13 events, including both scouted ones.

The rules, points and field shapes are in [season.json](season.json).

## Files

| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_spartronics4915.csv` | one scout's form for one robot in one match | 857 | FRC 4915 |
| `cycles_spartronics4915.csv` | one cube placed in auto, with its time | 211 | FRC 4915 |
| `pit_pnw_crossteam.csv` | one team's averages at one event | 64 | several teams, published by FRC 4915 |
| `matches.csv` | one alliance in one match | 2,048 | official results |
| `teams.csv` | one team at one event | 468 | official results |
| `season_matches.csv` | one match, anywhere in the world | 16,930 | official results |
| `season_teams.csv` | one team's whole season | 3,617 | official results |
| `events.csv` | one event | 178 | official results |
| `epa_history.csv` | one team after one match | 14,377 | official results |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2018wamou` | Mount Vernon, Washington | 1 | 4915, 78 matches, 423 clean robot-matches |
| `2018orore` | Clackamas, Oregon | 1 | averages only |
| `2018orwil` | Wilsonville, Oregon | 2 | averages only |
| `2018isde1` | Israel District Event 1 | 2 | not scouted |
| `2018waahs` | Auburn, Washington | 3 | averages only |
| `2018wayak` | SunDome, Washington | 3 | averages only |
| `2018wasno` | Glacier Peak, Washington | 4 | 4915, 72 qualification matches (338 clean robot-matches) and playoffs (46) |
| `2018waspo` | West Valley, Washington | 4 | averages only |
| `2018waamv` | Auburn Mountainview, Washington | 5 | averages only |
| `2018iscmp` | Israel District Championship | 5 | not scouted |
| `2018cars` | Carson Division, Championship in Detroit | 8 | not scouted |
| `2018cmptx` | Einstein, Championship finals in Houston | 8 | not scouted |
| `2018cmpmi` | Einstein, Championship finals in Detroit | 8 | not scouted |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. Yes/no columns are 1 and 0.

## Scouting files

### scouting_spartronics4915.csv

One row per form, with totals for one robot in one match. The team does not describe how its scouts worked, so we only know what is on the form. Keep only `on_schedule` = 1 and `entry` = 1. That gives one good row per robot and match.

An empty cell means that the scout wrote nothing. At Mount Vernon, scouts skipped the box when the number was zero. So for the cube counts there, read an empty cell as 0.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team` | where, when and who | `2018wamou`, `qm12`, `4915` |
| `match_number` | the number the scout typed. 100 to 113 are playoff matches | 1 to 115 |
| `alliance` | from the official schedule. Empty if the team did not play that match | `red`, `blue` |
| `on_schedule` | 1 if the team really played that match | 0, 1 |
| `entry` | 2 marks a second form for the same robot and match | 1, 2 |
| `scout` | code for one scout, the same at both events | `S01` to `S24` |
| `start_position` | starting place, named after the side of the hall, not the side of the alliance | `judge_side`, `middle`, `spectator_side` |
| `preloaded` | started with a cube | 0, 1 |
| `auto_crossed_line` | crossed the auto line | 0, 1 |
| `auto_switch1_s_left`, `auto_switch2_s_left` | seconds left in auto when the first and second cube went on the switch. 0 means no cube | 0 to 15 |
| `auto_scale1_s_left`, `auto_scale2_s_left` | the same for the scale | 0 to 10 |
| `auto_dropped_cube`, `auto_wrong_switch_side` | dropped the cube in auto; put it on the wrong side of the switch | 0, 1 |
| `cubes_own_switch`, `cubes_opp_switch`, `cubes_scale` | cubes placed in teleop on the own switch, the opponent switch and the scale | cubes |
| `cubes_exchange` | cubes put through the exchange, mostly for the vault | cubes |
| `cubes_missed_switch`, `cubes_missed_scale` | cubes that missed the switch or the scale | cubes |
| `cubes_dropped` | cubes dropped while driving | cubes |
| `endgame` | how the robot finished. The form does not explain `climb_side` | `parked`, `not_parked`, `climb_main_rung`, `climb_side`, `climb_plus_1_partner`, `climb_plus_2_partners`, `failed_climb`, `failed_climb_with_partner`, `no_climb_but_1_partner`, `defense` |
| `climb_time_s` | how long the climb took. 0 means no climb | seconds, 0 to 30 |
| `defense_pct` | how much of the match the robot defended, as a guess | percent, 0 to 100 |
| `placer_rating`, `driver_rating` | the scout's opinion of the cube handling and of the driving | 0 to 10 |
| `disabled`, `robot_failure`, `tipped`, `reckless_driving` | what went wrong in the match | 0, 1 |
| `tech_foul`, `red_card`, `yellow_card` | penalties the scout saw | 0, 1 |

### cycles_spartronics4915.csv

The auto times from the file above, with one row per cube. Zeros are left out. There are no times for teleop cubes.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team`, `alliance`, `on_schedule`, `entry`, `scout`, `start_position` | as above | |
| `target` | where the cube went | `switch` (182 rows), `scale` (29 rows) |
| `cube_order` | first or second cube on that target | 1, 2 |
| `s_left_in_auto` | seconds left in auto | 1 to 15 |
| `s_elapsed` | seconds since the match started: 15 minus the column before | 0 to 14 |

### pit_pnw_crossteam.csv

Averages for 64 teams, collected by several Pacific Northwest teams to prepare for the district championship. Despite its name, it holds match averages, not pit interviews. Each team appears once, with its best event before the championship.

| Column | Meaning | Values |
|---|---|---|
| `event`, `week` | the event the averages come from | 8 events, weeks 1 to 5 |
| `team`, `team_name` | who. The name is empty for 42 teams | |
| `on_portland_list` | 1 if the sheet marked the team for the championship in Portland | 0, 1 |
| `video_scouted` | 1 if the numbers come from video of the last three matches (one team) | 0, 1 |
| `avg_cubes_total`, `avg_cubes_teleop` | all cubes, and teleop cubes only | cubes per match |
| `avg_auto_switch`, `avg_auto_scale` | cubes placed in auto | cubes per match |
| `avg_tele_switch`, `avg_tele_opp_switch`, `avg_tele_exchange`, `avg_tele_scale` | cubes placed in teleop, by place | cubes per match |
| `max_switch`, `max_opp_switch`, `max_exchange`, `max_scale` | best single match | cubes |
| `climb_pct` | share of matches with a climb | percent, 0 to 91 |
| `climb_assist` | can help a partner climb. Known for 7 teams only | `yes`, `marginal`, `unproven` |
| `opp_switch_reported` | 0 means that the two switches were counted together in `avg_tele_switch` (13 teams) | 0, 1 |

## Official files

`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

These columns exist only in 2018. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `auto_run_points` | points for robots that crossed the auto line | already points: 5 per robot |
| `auto_switch_secs` | time the alliance owned its switch in auto | 2 points each |
| `auto_scale_secs` | time the alliance owned the scale in auto | 2 points each |
| `teleop_switch_secs` | time the alliance owned its switch in teleop | 1 point each |
| `teleop_scale_secs` | time the alliance owned the scale in teleop | 1 point each |
| `vault_points` | points for cubes in the vault | already points: 5 per cube, 45 at most |

The columns add up exactly in all 2,044 alliances that have score parts:

- `auto` = `auto_run_points` + 2 x (`auto_switch_secs` + `auto_scale_secs`)
- `teleop` = `teleop_switch_secs` + `teleop_scale_secs` + `vault_points`
- `endgame` is parking (5 per robot) and climbing (30 per robot), including the climb from Levitate.

The two bonus columns, only in qualification matches:

- `rp1` is Auto Quest: all three robots crossed the line and the alliance owned its switch when auto ended.
- `rp2` is Face the Boss: three climbs, one of which may come from Levitate. It is 1 exactly when `endgame` is 90.

A win is worth 2 ranking points and a tie 1.

## Watch out

- Scouting: keep only `on_schedule` = 1. In the other 40 rows the match or team number does not fit the schedule.
- Scouting: keep only `entry` = 1. Ten robot-matches have two forms.
- Scouting: turn empty cube counts at `2018wamou` into 0. If you skip them, the averages come out far too high.
- Scouting: cube counts are for teleop only. Auto cubes are in the `auto_` columns.
- Scouting: an auto time of 0 is not a cube at the last second. A few scouts typed 0 when there was no cube. Use only times above 0.
- Scouting: a few scouts seem to have typed the seconds gone instead of the seconds left. One time says 15 seconds left, which is not possible.
- Scouting: `start_position` is a side of the hall. Red and blue robots with the same value did not start on the same side of their own wall.
- Scouting: Levitate is not on the form, so official endgame points are often 25 or 30 higher.
- Scouting: ratings and `defense_pct` are opinions. Each scout has a different scale, and about 45% of the `defense_pct` cells are empty.
- Scouting: not every match is complete. All six robots were scouted in 46 of 78 matches at `2018wamou` and in 15 of 72 qualification matches at `2018wasno`.
- Averages file: these are best events, so every team looks better than usual. The numbers come from different teams, who may count differently.
- Averages file: for teams with `opp_switch_reported` = 0, do not compare `avg_tele_switch` with the others.
- Official: the `teleop_..._secs` columns count seconds under Boost twice, and Force also counts as owning. They can go above the 135 seconds of teleop. The highest value is 147.
- Official: cubes and points are different things. An alliance is paid for time, so one cube can be worth 100 points or nothing.
- Official: ratings such as OPR are weak in 2018, because three robots share the same ownership time.
- Official: four alliances have a score of 0 and empty score parts: `2018cars` sf1m2 red, `2018iscmp` qf1m2 blue, `2018wayak` qf2m2 red and sf2m1 blue. Drop them from averages.
- Official: `rp1` and `rp2` are always 0 in playoff matches. Use only `level` = `qm` for bonus rates.
- Official: for 14 teams, `rps` is 1 to 4 lower than the sum of their match results and bonuses. Use `rps` for the ranking.
- Official: both Einstein events played a round robin, `sf1m1` to `sf1m15`, and then a final. They have no qualification matches and no ranks.
- Official: first and second picks are filled in only for `2018cars`, `2018iscmp`, `2018isde1`, `2018wamou` and `2018wasno`. At the other events only the captains have a `pick` (0).

## How close is the scouting to the real scores?

The table uses only qualification alliances with all three robots scouted. Empty cube counts are read as 0.

| Check | `2018wamou` | `2018wasno` |
|---|---|---|
| Alliances with three scouted robots | 117 | 56 |
| Exchange cubes, scouted divided by official vault cubes | 90.9% | 93.2% |
| Average miss in vault cubes per alliance | 0.9 | 0.9 |
| Vault cubes within one of the official number | 84% | 82% |
| Auto-runs exactly right | 90 of 107 | 36 of 45 |
| A cube on the switch in auto was seen exactly when the switch was owned in auto | 111 of 117 | 55 of 56 |
| Official endgame is 0, 25 or 30 points above the scouted one | 78 of 106 | 35 of 49 |
| Correlation of all teleop cubes with teleop points | 0.61 | 0.66 |

- The vault is the best check, because it pays per cube. Scouts miss a little less than one cube per alliance.
- An endgame difference of 25 or 30 is what one Levitate adds. The scouts could not record it.
- The low correlation with teleop points is mostly the game, not the scouts: points came from time.
- Ten robots have two forms. The two scouts agree on the end of the match in 5 of the 9 cases where both filled it in.

## Credit and licence

| File | Team | Link | Licence |
|---|---|---|---|
| `scouting_spartronics4915.csv`, `cycles_spartronics4915.csv` | FRC 4915 Spartronics | [DataProcessing](https://github.com/Spartronics4915/DataProcessing) | GNU GPL, version 3 |
| `pit_pnw_crossteam.csv` | several Pacific Northwest teams, published by FRC 4915 Spartronics | [DataProcessing](https://github.com/Spartronics4915/DataProcessing) | GNU GPL, version 3 |

- **If you pass these files on:** keep [LICENSE-spartronics4915.txt](data/LICENSE-spartronics4915.txt) with them. It holds the notice, the list of changes and the full licence.
- **If you change them and publish the result:** publish it under the GPL version 3 too, and say what you changed and when.
- **Changes made here:** columns were renamed and empty columns dropped. Scout names became codes, and comments were removed. Match keys, `alliance` and the schedule check were added from the official schedule. Text in number columns was left empty. The auto times were copied into a file of their own.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
