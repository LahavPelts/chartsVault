# 2020 INFINITE RECHARGE: the data

FRC 6328 Mechanical Advantage scouted two events and shared the results: the Northern Connecticut district event in week 1 of 2020, and Chezy Champs, an off-season event in October 2021 with nearly the same game. Together that is 845 robot-matches, plus pit data on 38 robots. The official results cover the Connecticut event and two events in Israel.

The 2020 season stopped in March because of the pandemic. Only one event in week 3 has results, and there were no championships. The rules, points and field shapes are in [season.json](season.json).

## Files

| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_6328_ctnct.csv` | one robot in one qualification match | 456 | FRC 6328 |
| `scouting_6328_chezy2021.csv` | one robot in one qualification match, played in 2021 | 389 | FRC 6328 |
| `pit_6328_ctnct.csv` | one team | 38 | FRC 6328 |
| `matches.csv` | one alliance in one match | 480 | official results |
| `teams.csv` | one team at one event | 102 | official results |
| `season_matches.csv` | one match, anywhere in the world | 4,634 | official results |
| `season_teams.csv` | one team's whole season | 2,001 | official results |
| `events.csv` | one event | 52 | official results |
| `epa_history.csv` | one team after one match | 1,531 | official results |
| `season_calendar.csv` | one competition week in 2019 or 2020 | 11 | counted from the official event lists |

| Code | Event | When | Scouting | Official files |
|---|---|---|---|---|
| `2020ctnct` | Northern Connecticut district event | week 1 | 38 teams, all 76 qualification matches | yes |
| `2020isde1` | Israel District Event 1 | week 1 | none | yes |
| `2020isde2` | Israel District Event 2 | week 1 | none | yes |
| `2021cc` | Chezy Champs, off-season, California | October 2021 | 39 teams, all 65 qualification matches | no |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded" or "does not apply", never zero. Yes/no columns are 1 and 0.

## Scouting files

### scouting_6328_ctnct.csv and scouting_6328_chezy2021.csv

One row per robot and match. The scouts used the team's own app, [AdvantageScout](https://github.com/Mechanical-Advantage/AdvantageScout), with counters for power cells, a stopwatch and star ratings. The files do not say who scouted, or how many scouts there were.

These columns are in both files:

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team` | where, when and who | `qm12` is qualification match 12 |
| `alliance` | colour from the official schedule. Use this one | `red`, `blue` |
| `alliance_as_scouted` | colour the scout chose | `red`, `blue` |
| `start_position` | place along the initiation line, seen by the robot's own drivers. Right is the side of the power port and the own trench | `left`, `center`, `right` |
| `left_line` | left the initiation line in auto | 0, 1 |
| `auto_bottom`, `auto_outer`, `auto_inner` | power cells scored in auto, by port | count |
| `tele_bottom`, `tele_outer`, `tele_inner` | power cells scored in teleop, by port | count |
| `auto_missed_bottom`, `tele_missed_bottom` | missed shots at the bottom port | count |
| `auto_missed_high`, `tele_missed_high` | missed shots at the outer and inner ports together | count |
| `climb_attempted`, `climbed` | tried to hang; was hanging at the end | 0, 1 |
| `park_attempted`, `parked` | tried to park; was parked at the end | 0, 1 |
| `endgame` | result, from the two columns above | `hang`, `park`, `none` |
| `shot_from_wall` | shot from against the wall under the port, at any time in the match | 0, 1 |
| `shot_from_near_side`, `shot_from_far_side` | shot from the half with the power port; from the half with the own drivers. A robot can have several of the three | 0, 1 |
| `disabled` | fell over or did not work for more than half of the match | 0, 1 |
| `intake_rating` | how well it picked up power cells: 1 usually fails, 5 perfect. Empty if it took none from the floor | 1 to 5 |
| `final_score_as_scouted` | final score of the alliance, typed in by the scout as a check | points |
| `official_score`, `official_opp_score` | official final score of this alliance and of the other one. The same value stands on every robot of the alliance | points |

These columns were calculated from the ones above:

| Column | Meaning | Values |
|---|---|---|
| `auto_cells`, `tele_cells`, `cells` | power cells scored in auto, in teleop and together | count |
| `shots` | power cells scored plus missed | count |
| `auto_points` | 5 for leaving the line, then 2, 4 or 6 for each bottom, outer or inner cell | points |
| `tele_cell_points` | 1, 2 or 3 for each bottom, outer or inner cell | points |
| `endgame_points` | 25 for a hang, 5 for a park. The 15 points for a level switch belong to the alliance and are not in here | points |
| `robot_points` | the three columns above together, plus 10 for rotation control | points |

Only in `scouting_6328_ctnct.csv`:

| Column | Meaning | Values |
|---|---|---|
| `rotation_attempted`, `rotation_done` | tried rotation control on the control panel; finished it | 0, 1 |
| `driver_rating` | 1 mostly busy manoeuvring, 5 very efficient. Empty if the robot did not move in teleop | 1 to 5 |
| `played_defense`, `defense_rating` | played defence; how well: 1 barely in the way, 5 shut the opponent down. The rating is empty if it did not defend | 0, 1; 1 to 5 |
| `was_defended`, `under_defense_rating` | an opponent defended against it; how well it coped: 1 shut down, 5 not affected. The rating is empty if nobody defended | 0, 1; 1 to 5 |

Only in `scouting_6328_chezy2021.csv`:

| Column | Meaning | Values |
|---|---|---|
| `climb_seconds` | stopwatch time from entering the rendezvous point until the robot stops rising. Only for successful climbs | seconds, 1 to 32 |
| `shooting_speed_rating` | 1 slow single shots, 2 single shots, 3 empties the robot in about 15 s, 4 in under 8 s, 5 in under 2 s. Empty if it took no high shots | 1 to 5 |

### pit_6328_ctnct.csv

What teams said about their robots in the pits on day 1. These are claims, not results.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team` | where and who | |
| `drivetrain` | type of drive, sorted from typed answers | `tank`, `swerve`, `mecanum`, `other` |
| `west_coast_drive` | 1 if the answer said West Coast drive. 0 only means that it was not mentioned | 0, 1 |
| `wheel_count` | number of wheels. 22 of 38 teams | 4, 6, 8 |
| `top_speed_ft_s` | top speed. 25 teams | feet per second |
| `weight_lb` | weight without bumpers and battery. 37 teams | pounds |
| `height_in` | height when not extended. 32 teams | inches |
| `climb_reach_in` | highest reach while climbing. 24 teams. Empty means cannot climb, or no answer | inches |
| `can_leave_line`, `can_auto_high`, `can_auto_bottom` | can do this in auto | 0, 1 |
| `can_tele_high`, `can_tele_bottom` | can score in the high ports; in the bottom port | 0, 1 |
| `can_rotation_control`, `can_position_control` | can do this task on the control panel | 0, 1 |
| `can_lift_others` | can lift a partner | 0, 1 |
| `shoots_from_wall`, `shoots_from_near_side`, `shoots_from_far_side` | shooting places, as in the match files | 0, 1 |

## Official files

`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

These columns exist only in 2020. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `auto_init_line_points` | points for leaving the initiation line in auto | already points: 5 per robot |
| `auto_cells_bottom`, `auto_cells_outer`, `auto_cells_inner` | power cells scored in auto, by port | 2, 4 and 6 points each |
| `teleop_cells_bottom`, `teleop_cells_outer`, `teleop_cells_inner` | power cells scored in teleop, by port | 1, 2 and 3 points each |
| `control_panel_points` | points from the control panel | already points: 10 for rotation, 20 for position |
| `generator_points` | hang, park and level together, always the same as `endgame` | already points: 25 per hang, 5 per park, 15 for level |

The two bonus columns, only in qualification matches:

- `rp1` is the energized shield generator: all three stages, so at least 49 power cells and both control panel tasks. Nobody in `matches.csv` earned it.
- `rp2` is the operational shield generator: at least 65 endgame points. 55 of 388 alliances (14%) earned it.

A win is worth 2 ranking points and a tie 1.

`season_calendar.csv` has only four columns: `year`, `week`, `events` and `matches`. It compares the full 2019 season with the short 2020 one. Week 8 is the championship.

## Watch out

- `2021cc` was played in October 2021 under changed rules. Always label it as an off-season event.
- At `2021cc` there was no control panel, the first bonus point needed only 50 power cells, and playoff alliances had four teams. Points for the line, power cells, hang, park and level were the same.
- Do not read the difference between the two events as progress. One is a week 1 district event, the other an invitational for strong teams 20 months later.
- Both scouting files have qualification matches only.
- Red and blue play in opposite directions. `start_position` is always seen by the robot's own drivers.
- Inner and outer port are hard to tell apart from the stands. The scouts counted too many inner cells. The sum of both is safer.
- `left_line` runs low at `2020ctnct`: 334 robots scouted, 392 in the official results.
- A missing shooting place is not "did not shoot". 82 rows (`2020ctnct`) and 63 rows (`2021cc`) have shots but no place. The place is for the whole match, so shots cannot be split between places.
- The level bonus is not in the scouting. Sums of `robot_points` are therefore below the real score.
- Take one row per alliance before you average `official_score`.
- Ratings are opinions, and each scout has a different scale. Only 3 of 431 driver ratings are a 5.
- `parked` can be 1 with `park_attempted` 0 (44 rows and 23 rows). Use `parked` or `endgame`.
- `alliance_as_scouted` is wrong in 3 rows (`2020ctnct`) and 1 row (`2021cc`).
- `2021cc` qm5 has only two red robots.
- `climb_seconds` is missing for 4 of 232 climbs. Eight of the times are below 4 seconds, and one is 1 second. The stopwatch was probably started late.
- Only two rows at `2021cc` have cells in the bottom port, both exactly 6 in auto (team 973 in qm42, team 5419 in qm65).
- Pit data: a few answers look odd and were left as they are, such as 68 lb (team 5491), a reach of 27 in (team 3555) and 7 ft/s (team 2590).
- Official: 11 matches in `season_matches.csv` have score parts for only one alliance. Drop them before you compare the two sides.
- Official: `rp1` and `rp2` are always 0 in playoff matches. Use only `level` = `qm` for bonus rates.

## How close is the scouting to the real scores?

The tables use only alliances with all three robots scouted. A percentage is the scouted total divided by the official total.

`2020ctnct`, 152 alliances:

| Check | Scouted | Official | Share | Average miss per alliance | Exactly right |
|---|---|---|---|---|---|
| Auto points | 4,434 | 4,476 | 99.1% | 6.0 points | 44 of 152 |
| Teleop points | 2,639 | 2,711 | 97.3% | 2.7 points | 50 of 152 |
| Points for leaving the line | 1,670 | 1,960 | 85.2% | 2.0 points | 96 of 152 |
| Power cells in auto | 645 | 586 | 110.1% | | |
| Power cells in teleop | 1,327 | 1,399 | 94.9% | | |
| Inner port cells, auto and teleop | 318 | 255 | 124.7% | | |

- The auto total looks better than it is. The scouts missed robots that left the line and counted too many power cells, and the two errors nearly cancel.
- The endgame fits in 127 of 152 alliances (84%): the official points are equal to the scouted ones, or 15 higher because of a level switch.
- The scouts typed in the right final score in 430 of 456 rows.

`2021cc`, 129 alliances:

- Only the final score is known, so the parts cannot be checked.
- The three robots together make 88.1% of the final score. The final score is 20 points higher on average, partly because of level and foul points.
- In 23 of 129 alliances the scouted sum is above the final score, by up to 43 points. Do not trust a single match too much.
- The scouts typed in the right final score in 373 of 389 rows.

The official files fit the rules: the point values above rebuild `auto`, `teleop`, `endgame` and `score` exactly in all 480 rows, and `rp2` fits the 65 point limit in all 388 qualification rows.

## Credit and licence

| File | Team | Link | Licence |
|---|---|---|---|
| `scouting_6328_ctnct.csv`, `pit_6328_ctnct.csv` | FRC 6328 Mechanical Advantage | [6328 Northern CT scouting data](https://www.chiefdelphi.com/t/379694) | no licence. Posted for everyone as part of the Open Alliance |
| `scouting_6328_chezy2021.csv` | FRC 6328 Mechanical Advantage | [6328 Chezy Champs scouting data](https://www.chiefdelphi.com/t/396945) | no licence. Posted for everyone in the forum |

- **If you use these files:** name the team and link the thread. The posts share the data in public, but they do not say what others may do with it. Ask the team before you use it for anything other than FRC and learning.
- **Changes made here:** columns were renamed and codes became words. The official alliance and scores and the calculated columns were added. Zeros that meant "does not apply" were left empty.
- **Removed:** columns that were always zero, written answers in the pit file, and one empty pit row for a team that was not at the event.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
