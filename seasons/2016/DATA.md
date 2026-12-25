# 2016 FIRST STRONGHOLD: the data

The scouting covers five events and 2,655 robot-matches. FRC 1678 Citrus Circuits scouted every qualification match at three regionals in California and in the Hopper Division at the Championship: 2,238 robot-matches. FRC 3663 CPR scouted the first 70 qualification matches of the Glacier Peak district event in Washington: 417 robot-matches. The official results cover eight events, including all five of those.

The rules, points and field shapes are in [season.json](season.json).

## Files

| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_citrus1678.csv` | one robot in one qualification match | 2,238 | FRC 1678 |
| `cycles_citrus1678.csv` | one timed try at crossing a defense | 8,408 | FRC 1678 |
| `pit_citrus1678.csv` | one team at one event | 248 | FRC 1678 |
| `scouting_cpr3663.csv` | one robot in one qualification match | 417 | FRC 3663 |
| `cycles_cpr3663.csv` | the made or the missed shots of one robot at one goal, in one part of one match | 205 | FRC 3663 |
| `matches.csv` | one alliance in one match | 1,592 | official results |
| `teams.csv` | one team at one event | 451 | official results |
| `season_matches.csv` | one match, anywhere in the world | 13,286 | official results |
| `season_teams.csv` | one team's whole season | 3,114 | official results |
| `events.csv` | one event | 135 | official results |
| `epa_history.csv` | one team after one match | 12,470 | official results |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2016ista` | Israel Regional | 1 | not scouted |
| `2016cama` | Central Valley Regional | 2 | 1678, 82 matches, 492 robot-matches |
| `2016wasno` | Glacier Peak, Pacific Northwest district | 2 | 3663, 70 of 76 matches, 417 robot-matches |
| `2016cada` | Sacramento Regional | 4 | 1678, 80 matches, 480 robot-matches |
| `2016casj` | Silicon Valley Regional | 6 | 1678, 86 matches, 516 robot-matches |
| `2016hop` | Hopper Division, Championship | 8 | 1678, 125 matches, 750 robot-matches |
| `2016new` | Newton Division, Championship | 8 | not scouted |
| `2016cmp` | Einstein, Championship finals | 8 | not scouted |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded", never zero. Yes/no columns are 1 and 0.

## Scouting files

### scouting_citrus1678.csv

One row per robot and match. Scouts tapped buttons on tablets with an app the team built. Each scout watched one robot. A senior scout watched a whole alliance, ranked its robots and typed in the score. The file has 187 teams and 373 matches.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team`, `alliance` | where, when and who | `2016cama`, `qm12`, 12, 1678, `red` or `blue` |
| `scout` | code for the person who scouted | `S01` to `S25` |
| `disabled` | dead or missing at the start | 0, 1 |
| `incapacitated` | stopped working during the match | 0, 1 |
| `auto_reach` | reached a defense in auto | 0, 1 |
| `auto_cross_success`, `auto_cross_fail`, `tele_cross_success`, `tele_cross_fail` | crossings that worked and that failed, in auto and in teleop | count |
| `auto_midline_balls_taken`, `auto_midline_balls_knocked` | boulders picked up from the midline, or pushed off it, in auto | count |
| `auto_high_made`, `auto_high_missed`, `auto_low_made`, `auto_low_missed` | boulders shot in auto at the high and low goals | count |
| `tele_high_made`, `tele_high_missed`, `tele_low_made`, `tele_low_missed` | the same for teleop | count |
| `tele_ground_intakes` | boulders picked up from the floor in teleop | count |
| `tele_shots_blocked` | shots by opponents that this robot blocked | count |
| `challenge`, `scale` | how the robot finished. Never both | 0, 1 |
| `cat_a_unaffected`, `cat_a_slowed`, `cat_a_beached` | crossings of the Portcullis or the Cheval de Frise that went smoothly, slowed the robot down, or got it stuck. Empty for `2016cama` | count |
| `rank_speed`, `rank_torque`, `rank_ball_control`, `rank_defense` | the senior scout's opinion inside the alliance | 1 worst, 3 best, 4 best on the whole field |
| `rank_evasion`, `rank_agility` | the same. Evasion exists only for `2016cama`, agility only for the other three events | 1 to 4 |
| `defense_2`, `defense_3`, `defense_4`, `defense_5` | the defenses this alliance had to cross, by position. Position 1 is always the Low Bar. The audience chose position 3 | names such as `rock_wall` |
| `alliance_score`, `opponent_score`, `alliance_breach`, `alliance_capture` | the result as the senior scout typed it, not the official one | points; 0, 1 |

### cycles_citrus1678.csv

The crossings of the same matches, one by one, with a time. The counts match `scouting_citrus1678.csv` exactly. There are 7,307 crossings that worked and 1,101 that failed.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team`, `alliance`, `scout` | as above | |
| `period` | part of the match | `auto`, `teleop` |
| `defense`, `defense_name` | which defense, as a key and as a name | `low_bar`, Low Bar |
| `category` | the group the defense belongs to | `A`, `B`, `C`, `D`, `Low Bar` |
| `position` | place in the outer works | 1 to 5 |
| `success` | the robot got across | 0, 1 |
| `attempt` | order among the same robot's tries with the same match, period, defense and result. The order across different defenses is not known | 1, 2, 3 and up |
| `seconds` | time between two taps on the tablet | 0.267 to 147.673 |

### pit_citrus1678.csv

What the pit scouts wrote down about each robot. The form changed between events, so many columns exist only for some of them. The form shows no units. Inches and pounds are worked out from the values.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team` | where and who | |
| `wheels` | number of wheels. 0 means treads only | count |
| `bumper_height_in`, `drivebase_length_in`, `drivebase_width_in`, `ball_release_height_in` | size of the robot, and the height at which the boulder leaves the shooter. Only `2016cama` | inches |
| `available_weight_lb` | weight the robot could still add. Not at `2016cama` | pounds |
| `low_bar_addon_rating`, `shot_blocker_addon_rating` | how easily a low bar or shot blocking part could be added. Only `2016cama` | 1 to 5 |
| `addon_rating` | how easily any part could be added. Only `2016cada` and `2016casj` | 1 to 5 |
| `programming_language` | language of the robot code. Only `2016hop` | `Java`, `LabVIEW`, `C++`, `Other` |
| `pit_organization`, `pit_organization_score` | how tidy the pit was, as a word and as a number | `Terrible` 1, `Bad` 2, `OK` 3, `Good` 4, `Great` 5 |

### scouting_cpr3663.csv

One row per robot and match. Six scouts filled in paper forms, and one person typed them into Excel. The file has 41 team numbers, three of them only in rows with a typing error.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team`, `alliance` | as typed in | |
| `in_schedule` | 1 if the team really played that match on that alliance | 0, 1 |
| `dead_bot`, `no_show` | the robot did not work; the robot was not there. The rest of these rows is mostly empty | 0, 1 |
| `auto_reach`, `auto_cross` | reached or crossed a defense in auto | 0, 1 |
| `portcullis_on_field`, `cheval_de_frise_on_field` | which Category A defense was on the field | 0, 1 |
| `auto_cross_*`, `tele_cross_*` | crossings of each of the nine defenses that worked | count |
| `auto_fail_*`, `tele_fail_*` | crossings of each defense that failed | count |
| `auto_high_made`, `auto_high_missed`, `auto_low_made`, `auto_low_missed`, and the same four with `tele_` | boulders shot at the high and low goals | count |
| the same eight names with `_zone` | where the robot shot from. The letters are explained below | `A` to `M`, `LB`, `X`, `Y`, `Z` |
| `breach_bonus`, `capture_bonus` | ticks for a breach and a capture | 0, 1 |
| `challenge`, `challenge_fail`, `scale`, `scale_fail` | how the robot finished, and tries that failed | 0, 1 |
| `scale_position` | side of the tower used for the try | `X`, `Y`, `Z` |
| `fouls` | fouls by this robot | count |

### cycles_cpr3663.csv

The shots from the same forms, 297 in all, one row for each robot, match, period, goal and result. The form had room for one zone on each line. So the zone is the robot's usual spot, not the place of every shot.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `match_number`, `team`, `alliance` | as above | |
| `period`, `goal` | part of the match and which goal | `auto`, `teleop`; `high`, `low` |
| `success`, `shots` | scored or missed, and how many boulders | 0, 1; 1 to 5 |
| `zone`, `zone_name` | code and name of the place | see below |
| `zone_row`, `zone_col` | place in the courtyard grid. Row 1 is nearest the tower | 1 to 3; 1 to 5 |
| `zone_x_m`, `zone_y_m` | rough middle of the zone in metres, drawn as if every robot attacks the blue tower | metres |

Looking at the tower, the courtyard zones are `A B`, the tower, `C` in row 1, then `D E F G H` in row 2 and `I J K L M` in row 3. `X`, `Y` and `Z` are the left, centre and right batter ramps. `LB` is the lane behind the Low Bar.

## Official files

`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

These columns exist only in 2016. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `auto_reach_points` | points for robots that reached a defense in auto without crossing | already points: 2 per robot |
| `auto_crossing_points` | points for crossings in auto | already points: 10 per robot |
| `auto_low_boulders` | boulders in the low goals in auto | 5 points per boulder |
| `auto_high_boulders` | boulders in the high goals in auto | 10 points per boulder |
| `teleop_crossing_points` | points for crossings in teleop | already points: 5 per crossing |
| `teleop_low_boulders` | boulders in the low goals in teleop | 2 points per boulder |
| `teleop_high_boulders` | boulders in the high goals in teleop | 5 points per boulder |
| `challenge_points` | points for robots on the batter at the end | already points: 5 per robot |
| `scale_points` | points for robots hanging from the tower at the end | already points: 15 per robot |
| `defenses` | crossings that counted, auto and teleop together. It is not the number of damaged defenses | no extra points, 0 to 10 |
| `boulders` | all boulders scored, the sum of the four boulder columns | no extra points. Each one takes 1 strength from the tower |

The two bonus columns:

- `rp1` is the breach: at least 4 of the 5 defenses crossed twice.
- `rp2` is the capture: the tower is at strength 0 or lower, and all three robots challenge or scale different sides of it. The tower started at 8, and at 10 at the Championship.

Each is worth 1 ranking point in qualification matches. In playoff matches a breach is worth 20 points and a capture 25 points instead. A win is worth 2 ranking points and a tie 1.

## Watch out

- In playoff matches `auto` + `teleop` + `endgame` + `foul` is less than `score` when there is a bonus. Add 20 for `rp1` and 25 for `rp2`. The files have no column for these points.
- `rp1` and `rp2` are also filled in for playoff matches, where they mean bonus points. Use only `level` = `qm` for ranking points.
- One alliance has a score of 0 and empty score parts: `2016new` sf1m2 red. Drop it from averages.
- 8 crossings that count do not always make a breach. In 15 qualification cases they were spread over the defenses in a way that left two of them undamaged.
- Do not compare capture rates at the Championship with earlier events without saying that the tower was stronger there.
- Einstein (`2016cmp`) has only playoff matches and no ranks. Its `pick` column shows only the captains.
- Citrus: only the first crossing of a robot in auto counts, and only two crossings of each defense count for an alliance. Scouts wrote down all of them, so do not multiply the counts by the points.
- Citrus: three Hopper robots were never scouted: 869 in qm83, 5910 in qm55 and 5996 in qm84. Their match columns are empty.
- Citrus: one person can have two `scout` codes, because the way of typing names changed between Sacramento and Silicon Valley.
- Citrus: the `rank_` columns are opinions and compare a robot only with its two partners. In `rank_defense` 9 out of 10 values are 2, so a 2 often says little.
- Citrus: `seconds` depends on when the scout tapped. 142 times are under half a second, and 34 are over 30 seconds. Use medians, not averages.
- Pit: some values are jokes or typing errors and were left in: `wheels` 3000 and 9001 (971), `available_weight_lb` 7000 (148) and `ball_release_height_in` 973 (973). Filter them.
- Pit: `ball_release_height_in` is 0 for 11 robots. Read this as "no shooter" or "not known".
- CPR: keep only `in_schedule` = 1. In the other 6 rows the team, match or alliance is a typing error.
- CPR: nobody was recorded scaling, and `capture_bonus` is always 0. The official results have two scales in the scouted matches and one capture.
- CPR: `breach_bonus` was ticked for only about half of the real breaches. Use `rp1` from `matches.csv`.
- CPR: zone positions are rough, because the form has no measurements. Call a chart of them a zone map. One row has no zone.

## How close is the scouting to the real scores?

Points were worked out again from the robot rows and compared with the official points of the same alliance. Only alliances with all three robots scouted are used. "Error" is scouted minus official, so a minus sign means that scouts missed something. "Exact" is the share of alliances with exactly the official points.

| Team, event | Alliances | Auto error, exact | Teleop error, exact | Endgame error, exact |
|---|---|---|---|---|
| 1678, `2016cama` | 164 | +1.0, 70% | -2.5, 37% | -1.1, 77% |
| 1678, `2016cada` | 160 | +0.6, 76% | -1.8, 54% | -0.7, 86% |
| 1678, `2016casj` | 172 | -0.1, 85% | -2.6, 39% | -0.3, 85% |
| 1678, `2016hop` | 247 | +0.5, 81% | -2.9, 28% | -0.7, 79% |
| 3663, `2016wasno` | 130 | +2.3, 58% | -4.7, 28% | -2.3, 54% |

- For scale: an average alliance in the Citrus data has 48 official teleop points. The average teleop error is about 5% of that. In the CPR data it is 14%.
- Citrus counted 98% to 101% of the official high goals in teleop, but only 91% to 95% of the low goals.
- CPR counted 57 high goals in teleop where the official results have 56, but only 100 of 134 low goals and 188 of 241 challenges.
- Citrus line-ups agree with the official schedule in all 373 matches.
- The score typed in by the Citrus senior scout is the official one for 732 of 745 alliances. The breach agrees for 736 and the capture for all 745.

## Credit and licence

| File | Team | Link | Permission |
|---|---|---|---|
| `scouting_citrus1678.csv`, `cycles_citrus1678.csv`, `pit_citrus1678.csv` | FRC 1678 Citrus Circuits | [server-2016](https://github.com/frc1678/server-2016), [resources page](https://www.citruscircuits.org/resources.html) | public repository without a licence file. The team's resources page puts its source code under the GNU GPL, without a version. It does not mention data |
| `scouting_cpr3663.csv`, `cycles_cpr3663.csv` | FRC 3663 CPR | [forum thread](https://www.chiefdelphi.com/t/tableau-at-pnw-districts/150527/18) | no formal licence. The team posted the data and told readers they can load it into their own Tableau file and play with it |

- **Citrus Circuits files:** name the team and link the repository. It is not certain that the GPL covers these files. To be safe, treat them as GPL: keep this note with them, say what you changed, and publish a changed copy under the GPL too. Ask the team before any other use.
- **CPR files:** name the team and link the thread. Ask the team before you use the data for anything other than FRC and learning.
- **What the columns mean:** the Citrus columns are based on the team's [2016 scouting white paper](https://www.chiefdelphi.com/t/paper-citrus-circuits-2016-scouting-system-white-paper/152897) and the code of its apps.
- **Changes made to the Citrus files:** the team's database copies were turned into tables. Scout names became codes. Notes and photo links were left out, and so were pit columns that never changed. All times were turned into seconds. For Sacramento qm9, for team 5430 in Sacramento qm8 and for team 1678 in Silicon Valley qm61, an earlier copy was used because the later one was overwritten.
- **Changes made to the CPR files:** practice rows and 26 repeated rows were left out. When team 492 had two different rows in qm30, the first one was kept. Three zone cells that were not letters are empty. `in_schedule`, zone names and zone positions were added.
- **Official files:** the credits are in [DATA-SOURCES.md](../../docs/DATA-SOURCES.md).
