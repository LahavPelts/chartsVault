# 2019 DESTINATION: DEEP SPACE: the data

The scouting covers five events with 1,833 forms, one form per robot per match, plus 177 forms from one practice day. FRC 4915 Spartronics scouted two district events in Washington, FRC 6135 Arctos scouted the Ontario championship and an off-season event, and FRC 4611 OZone scouted the Buckeye Regional in Ohio. The official results cover nine events, including four of these five.

The rules, points and field shapes are in [season.json](season.json).

## Files

| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_4915_pnw.csv` | one scout's form for one robot in one match | 753 | FRC 4915 |
| `scouting_6135_ontario.csv` | one robot in one match | 547 | FRC 6135 |
| `scouting_4611_ohcl.csv` | one robot in one qualification match | 533 | FRC 4611 |
| `scouting_4611_ohcl_practice.csv` | one form for one robot in one practice match | 177 | FRC 4611 |
| `cycles_4611_ohcl.csv` | one placed game piece | 2,040 | FRC 4611 |
| `pit_4611_ohcl.csv` | one team | 60 | FRC 4611 |
| `matches.csv` | one alliance in one match | 1,452 | official results |
| `teams.csv` | one team at one event | 361 | official results |
| `season_matches.csv` | one match, anywhere in the world | 18,022 | official results |
| `season_teams.csv` | one team's whole season | 3,760 | official results |
| `events.csv` | one event | 193 | official results |
| `epa_history.csv` | one team after one match | 14,171 | official results |

The events in `matches.csv` and `teams.csv`, and the one event that is only in the scouting:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2019waamv` | Auburn Mountainview, Washington | 2 | 4915, 76 matches, 437 forms |
| `2019isde1` | Israel District Event 1 | 2 | not scouted |
| `2019wasno` | Glacier Peak, Washington | 4 | 4915, 76 matches, 316 forms |
| `2019ohcl` | Buckeye Regional, Ohio | 5 | 4611, 90 matches, 533 robot-matches |
| `2019iscmp` | Israel District Championship | 6 | not scouted |
| `2019oncmp1` | Ontario Championship, Science Division | 7 | 6135, 80 matches, 419 robot-matches |
| `2019cur` | Curie Division, Championship | 8 | not scouted |
| `2019cmptx`, `2019cmpmi` | Einstein, Championship finals in Houston and Detroit | 8 | not scouted |
| `2019onha3` | off-season event in Ontario, November 2019 | none | 6135, 25 matches, 128 robot-matches. No official results here |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded", never zero. Yes/no columns are 1 and 0.

## Scouting files

These columns mean the same in all the match scouting files:

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team` | where, when and who | `qm12` is qualification match 12, `pm12` practice match 12, `rr3` round-robin playoff match 3 |
| `alliance` | colour | `red`, `blue` |
| `ss_...` | placed in the sandstorm, the first 15 seconds | count |
| `tele_...` | placed after the sandstorm. The two never overlap, so add them for the whole match | count |
| `..._ship_hatch`, `..._ship_cargo` | panels and cargo on the cargo ship | 0 to 8 |
| `..._rocket_hatch_low`, `_mid`, `_high` and `..._rocket_cargo_low`, `_mid`, `_high` | panels and cargo on that level, both rockets together | 0 to 4 |
| `crossed_line` | left the HAB zone in the sandstorm | 0, 1 |
| `start_level` | HAB level at the start | 1, 2 |
| `climb_level` | HAB level at the end. 0 means not on the platform | 0 to 3 |

To turn them into points: 2 for each panel, 3 for each cargo, 3 x `start_level` if `crossed_line` is 1, and 0, 3, 6 or 12 for `climb_level` 0, 1, 2 or 3.

### scouting_4915_pnw.csv

One row per form, qualification matches only: 65 teams, 33 scouts. The scouts answered a form about one robot per match. The team does not describe the collection further. Not every robot was scouted: 415 of 456 robot-matches at `2019waamv` and 301 of 456 at `2019wasno`.

| Column | Meaning | Values |
|---|---|---|
| `alliance` | added from the official schedule. Empty if the team did not play that match | `red`, `blue` |
| `on_schedule` | 1 if the team really played that match | 0, 1 |
| `repeat_report` | 1 if the same robot and match has two forms | 0, 1 |
| `scout` | code for the person who scouted | `S01` to `S33` |
| `start_position` | starting place, named after who sits on that side of the field | `middle`, `spectator side`, `judge side` |
| `moved_sandstorm` | moved at all in the sandstorm | 0, 1 |
| `preload` | piece in the robot at the start | `hatch`, `cargo`, `none` |
| `ss_hatch`, `ss_cargo` | all pieces placed in the sandstorm. The place was not recorded | count |
| `tele_ship_...`, `tele_rocket_...` | as above | count |
| `missed_hatch`, `missed_cargo` | failed tries in the match. Not part of the placed counts | count |
| `defense_pct` | share of the match spent defending, guessed by the scout | 0 to 100, in steps of 10 |
| `defended_well`, `weak_to_defense` | the scout's opinion: defended successfully; is easily pushed or tipped | 0, 1 |
| `fouls`, `tech_fouls` | fouls seen by the scout | count |
| `disabled`, `failure`, `tipped`, `reckless` | was disabled; broke; fell over; drove recklessly | 0, 1 |
| `yellow_card`, `red_card` | cards seen by the scout | 0, 1 |

### scouting_6135_ontario.csv

One row per robot and match: 51 teams. The scouts used the team's own app, which has a stopwatch for defence. All matches at `2019oncmp1` are qualification matches. `2019onha3` has 18 qualification and 7 round-robin matches.

| Column | Meaning | Values |
|---|---|---|
| `start_level` | as above, but empty if the robot did not cross the line | 1, 2 |
| `ss_...`, `tele_...` | as above | count |
| `defense_sec` | time spent on the opponents' side of the field | seconds, 0 to 134 |
| `dropped_hatch` | panels dropped. Not part of the placed counts | count |
| `floor_hatch` | can pick up panels from the floor | 0, 1 |
| `tipped`, `broke` | fell over; broke down | 0, 1 |
| `alliance_score`, `alliance_rocket_rp`, `alliance_climb_rp` | official result of the whole alliance: score, complete rocket point, docking point. The same value stands on every robot of the alliance | points; 0, 1 |

### scouting_4611_ohcl.csv and scouting_4611_ohcl_practice.csv

The scouts used a web form on their phones, with drawings of the cargo ship and the rocket to tap on. The first file has the 90 qualification matches, the second the 30 practice matches of the day before. Both have all 60 teams. The practice file has no `alliance`, because there is no official practice schedule.

| Column | Meaning | Values |
|---|---|---|
| `scout` | code for the person who scouted. The codes are the same in both files and in the cycles, but not the same people as in the 4915 file | `S01` to `S26` |
| `submitted_at` | local time when the form was sent | date and time |
| `showed_up`, `started` | the robot came to the field; it started the match | 0, 1 |
| `start_level` | as above, but empty if the robot did not show up | 1, 2 |
| `preload` | piece in the robot at the start | `hatch`, `cargo`, `none` |
| `ss_...`, `tele_...` | as above | count |
| `ground_cargo`, `ground_hatch` | picked up that piece from the floor | 0, 1 |
| `defended` | played defence | 0, 1 |
| `failed` | broke or stopped working | 0, 1 |
| `fail_clock_sec` | when it stopped. The team does not explain it. It reads as seconds left on the match clock, so 150 is the start | seconds |
| `lifted_robot_to` | HAB level to which it lifted another robot | 2, 3 |
| `yellow_card`, `red_card` | cards seen by the scout | 0, 1 |

### cycles_4611_ohcl.csv

The same qualification matches, split into single pieces. One row is one filled place. The sums match `scouting_4611_ohcl.csv` exactly. There are no times and no order.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team`, `alliance`, `scout` | as above | |
| `phase` | part of the match | `sandstorm`, `teleop` |
| `piece`, `structure` | what and where | `hatch`, `cargo`; `cargo ship`, `rocket` |
| `level` | rocket level. Rocket only | `low`, `mid`, `high` |
| `rocket_code` | which of the two rockets. The team does not say which is which, so do not draw it on a field map | `f`, `b` |
| `face_code` | which side of the rocket. The team does not say which is which | `N`, `F` |
| `bay_code` | place on the cargo ship. 4 and 5 are the front bays. 3 and 6 are probably next to them and 1 and 8 at the back | 1 to 8 |
| `bay_area` | front or side of the ship | `front`, `side` |

### pit_4611_ohcl.csv

What teams said about their robots in the pits, before the matches. These are claims, not results.

| Column | Meaning | Values |
|---|---|---|
| `drivetrain` | type of drive, sorted from free text | `tank`, `west coast tank`, `mecanum`, `swerve`, `unclear` |
| `reach_low`, `reach_mid`, `reach_high` | can score on that rocket level | 0, 1 |
| `ground_cargo`, `ground_hatch` | can pick up that piece from the floor | 0, 1 |
| `climb_1`, `climb_2`, `climb_3`, `climb_max` | can climb to that HAB level; the highest one | 0, 1; 1 to 3 |
| `lift_2`, `lift_3` | can lift another robot to that level | 0, 1 |
| `defense_focus` | wants to play defence | `yes`, `no`, `sometimes` |
| `claimed_cycle_sec` | time for one cycle. Only 15 teams answered in seconds | seconds |
| `driver_years` | the driver's experience. A new driver is 0 | years |

## Official files

`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

These columns exist only in 2019. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `sandstorm_points` | points for leaving the HAB in the sandstorm, always the same as `auto` | already points: 3 from Level 1, 6 from Level 2, per robot |
| `ship_hatch` | panels on the cargo ship | 2 points each |
| `ship_cargo` | cargo in closed bays of the cargo ship | 3 points each |
| `rocket_hatch_low`, `rocket_hatch_mid`, `rocket_hatch_high` | panels on that level, both rockets together | 2 points each |
| `rocket_cargo_low`, `rocket_cargo_mid`, `rocket_cargo_high` | cargo on that level, both rockets together | 3 points each |
| `hab_climb_points` | points for the climb, always the same as `endgame` | already points: 3, 6 or 12 per robot |

The two bonus columns, only in qualification matches:

- `rp1` is the complete rocket: 6 panels and 6 cargo on one rocket. 12% of the alliances in `matches.csv` earned it.
- `rp2` is HAB docking: at least 15 climb points. 57% earned it.

A win is worth 2 ranking points and a tie 1.

## Watch out

- `auto` holds only the points for leaving the HAB. Panels and cargo placed in the sandstorm are counted in `teleop`.
- Cargo that was in the ship before the match scores for the alliance once a panel closes its bay, but no robot placed it. Robot sums are therefore below the official cargo.
- `rp1` and `rp2` are always 0 in playoff matches. Use only `level` = `qm` for bonus rates.
- `rp1` can be 1 without a full rocket, because it was also given after some fouls by the opponent. In 27 of 138 cases the counts are too low for a full rocket.
- Four playoff alliances have a score of 0 and empty score parts: `2019cur` qf4m1, `2019iscmp` sf1m1 and f1m2, all blue, and `2019wasno` qf4m2 red. Drop them from averages.
- Einstein (`2019cmptx`, `2019cmpmi`) has no qualification matches, no ranks and no OPR.
- Defence is measured in three ways: percent (4915), seconds (6135), yes or no (4611). Do not mix them.
- 4915: keep only `on_schedule` = 1. In the other 23 rows the team did not play that match.
- 4915: 14 robot-matches have two forms (28 rows). Use one, or average both.
- 4915: 73 to 86 rows are empty in the opinion, failure and card columns, because the scout skipped the question.
- 4915: one row has 11 fouls (`2019wasno` qm5, team 949). It is probably a typing mistake.
- 6135: 61 of 480 robot-matches are missing at `2019oncmp1`, and 22 of 150 at `2019onha3`. The team's own record for `2019onha3` qm7 red was unclear.
- 6135: take one row per alliance before you count `alliance_score` or the two point columns. They are empty for the last 10 matches of `2019onha3`.
- 4611: 7 of 540 robot-matches are missing, and `climb_level` is empty in 16 rows.
- 4611: 11 rows are robots that did not show up. Three of them still count as a climb: qm43 team 6870 (Level 3), qm62 team 7055 and qm75 team 1248 (Level 1).
- 4611: a `fail_clock_sec` above 150 is impossible: 230 in qm19, team 2340, and 250 in practice match pm5, team 5973.
- 4611 cycles: 12 places are marked in both phases for the same robot. 138 places are marked by two or more robots of the same alliance in the same match, but only one piece per place scores.
- 4611 practice: 50 of 177 rows are robots that did not show up, and three robot-matches have two forms. Teams 1507 in pm11 and 5413 in pm15 have 8 pieces in the sandstorm, which cannot be right.

## How close is the scouting to the real scores?

The table uses only alliances with all three robots scouted exactly once. A percentage is the scouted total divided by the official total. 100% means that they agree on average.

| Team, event | Alliances | Panels | Cargo | Climb points | Leaving the HAB | Average miss |
|---|---|---|---|---|---|---|
| 4915, `2019waamv` | 108 | 112.5% | 87.2% | 109.3% | 99.5% | 3.9 |
| 4915, `2019wasno` | 38 | 97.3% | 80.3% | 98.2% | 102.5% | 5.0 |
| 6135, `2019oncmp1` | 103 | 100.6% | 79.9% | 94.7% | 98.2% | 5.9 |
| 4611, `2019ohcl` | 173 | 98.6% | 85.3% | 98.7% | 98.7% | 4.7 |

"Average miss" is in points from panels and cargo, per alliance and match.

- Cargo is low everywhere, mostly because of the cargo that was in the ship before the match. At `2019ohcl`, adding the front-bay cargo cuts the average miss from 4.7 to 3.8 points.
- At `2019waamv` the scouts counted too many panels and too little cargo. The two errors nearly cancel, so the sum looks better than its parts.
- Climb points are exactly the official alliance total in 78% (`2019waamv`), 84% (`2019wasno`), 78% (`2019oncmp1`) and 72% (`2019ohcl`) of alliances. Points for leaving the HAB are exact in 70%, 79%, 79% and 73%.
- The alliance results in the 6135 file agree with the official ones in all 160 alliances at `2019oncmp1`.
- `2019onha3` and the practice matches cannot be checked, because there are no official results here.
- The official files fit the rules: 2 x panels + 3 x cargo is the `teleop` score in all 1,448 rows with score parts, and `rp2` fits the 15 point limit in all 1,152 qualification rows.

## Credit and licence

| File | Team | Link | Licence |
|---|---|---|---|
| `scouting_4915_pnw.csv` | FRC 4915 Spartronics | [DataProcessing](https://github.com/Spartronics4915/DataProcessing) | GNU GPL 3.0 |
| `scouting_6135_ontario.csv` | FRC 6135 Arctos | [scouting-database](https://github.com/Arctos6135/scouting-database) | MIT, Copyright (c) 2019 FRC Team Arctos 6135 |
| the four `4611` files | FRC 4611 OZone | [post in a forum thread](https://www.chiefdelphi.com/t/calling-all-scouting-data/363859/32) | no licence. The post invites readers to make a copy |

- **4915 file:** it stays under the GPL. If you share it or a changed version, keep the notice and the licence text, use the same licence, and say what you changed and when. Both are in [LICENSE-spartronics4915.txt](data/LICENSE-spartronics4915.txt).
- **6135 file:** if you copy it or a large part of it, you must keep the copyright line and the licence text. Both are in [arctos6135-2019.txt](../../docs/licenses/arctos6135-2019.txt).
- **4611 files:** the post says "make a copy if you want to interact with it". That is an invitation, not a licence. Name the team and link the post, and ask the team before you use the files for anything bigger. The post does not give a team number, but the spreadsheet itself points to team 4611.
- **Changes to the 4915 file:** columns were renamed. Scouts' names became codes, and five misspelled names were joined with the right scout. Comments were removed. `alliance`, `on_schedule` and `repeat_report` were added.
- **Changes to the 6135 file:** the database was turned into one table, and three test rows were removed.
- **Changes to the 4611 files:** the spreadsheet was split into tables. Scout numbers became codes. Comments, photos and device details were removed, and so were five test forms from 2020. Two practice times that made no sense were emptied, and the drivetrain answers were sorted into groups.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
