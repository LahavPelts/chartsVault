# 2022 RAPID REACT: the data

The scouting covers six events and 2,305 forms, one form per robot per match. FRC 111 WildStang scouted 1,653 robot-matches at two regionals in Illinois and in the Newton Division at the Championship. FRC 7451 AvengerRobotics filled in 652 forms at three events in Georgia. The official results cover nine events, including all six of those.

The rules, points and field shapes are in [season.json](season.json).

## Files

| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_wildstang.csv` | one robot in one qualification match | 1,653 | FRC 111 |
| `cycles_wildstang.csv` | one shooting cycle of one robot | 10,205 | FRC 111 |
| `pit_wildstang.csv` | one team at one event | 161 | FRC 111 |
| `scouting_avenger7451.csv` | one scout's form for one robot in one match | 652 | FRC 7451 |
| `matches.csv` | one alliance in one match | 1,650 | official results |
| `teams.csv` | one team at one event | 402 | official results |
| `season_matches.csv` | one match, anywhere in the world | 14,645 | official results |
| `season_teams.csv` | one team's whole season | 3,053 | official results |
| `events.csv` | one event | 183 | official results |
| `epa_history.csv` | one team after one match | 14,336 | official results |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Scouted by |
|---|---|---|---|
| `2022gadal` | Dalton, Georgia | 2 | 7451, 54 matches, 295 forms |
| `2022ilpe` | Central Illinois Regional | 3 | 111, 70 matches, 420 robot-matches |
| `2022gacar` | Carrollton, Georgia | 4 | 7451, 53 matches, 154 forms |
| `2022iscmp` | Israel District Championship | 4 | not scouted |
| `2022gacmp` | Peachtree District State Championship | 6 | 7451, 46 matches, 203 forms |
| `2022ilch` | Midwest Regional | 6 | 111, 79 matches, 471 robot-matches |
| `2022new` | Newton Division, Championship | 8 | 111, 127 matches, 762 robot-matches |
| `2022hop` | Hopper Division, Championship | 8 | not scouted |
| `2022cmptx` | Einstein, Championship finals | 8 | not scouted |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. An empty cell means "not recorded", never zero. Yes/no columns are 1 and 0.

## Scouting files

### scouting_wildstang.csv

One row per robot and qualification match, with totals for the whole match. The team's scouts filled it in with their own app, WildRank. It is raw data: the team did not correct it. Only qualification matches are included. It has 143 teams and 276 matches.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team` | where, when and who | `2022ilpe`, `qm12`, `111` |
| `alliance`, `station` | colour and position in the official line-up | `red`, `blue`; 1 to 3 |
| `auto_start` | starting spot, named after the auto it suits. The team gives no closer definition. Newton only | `five_ball` (the form's default), `two_ball`, `one_ball` |
| `taxi` | left the tarmac in auto | 0, 1 |
| `auto_cycles`, `teleop_cycles` | number of cycles entered | count |
| `auto_high_made`, `auto_high_missed`, `auto_low_made`, `auto_low_missed` | cargo in auto. High is the upper hub, low is the lower hub | balls |
| `teleop_high_made`, `teleop_high_missed`, `teleop_low_made`, `teleop_low_missed` | the same for teleop | balls |
| `defended_cycles` | teleop cycles in which the robot was defended | count |
| `climb` | rung reached. `none` means no attempt, `failed` means it tried and got nothing | `none`, `failed`, `low`, `mid`, `high`, `traversal` |
| `played_defense`, `broke_down` | played defence; broke down | 0, 1 |
| `slowed_by_defense` | was slowed by defence. Newton only | 0, 1 |
| `auto_cargo_points`, `teleop_cargo_points`, `climb_points` | calculated from the columns above with the official values. Taxi points are not included | points |
| `official_climb`, `official_taxi` | what the referees gave this robot, for checking the scouts. Empty for Newton and for `2022ilpe` from `qm51` on | same values as `climb` without `failed`; 0, 1 |

### cycles_wildstang.csv

The same matches, split into single trips. One row is one time a robot shot, in the order the scout entered it. The sums match `scouting_wildstang.csv` exactly.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team`, `alliance`, `station` | as above | |
| `phase` | part of the match | `auto`, `teleop` |
| `cycle` | order inside the phase. This is not a time | 1 to 19 |
| `auto_start` | as above, on auto rows at Newton only | |
| `location` | where the robot shot from | `fender`, `tarmac` (the form's default), `open_field`, `launch_pad`, `terminal` (only on the `2022ilpe` form, 24 rows) |
| `high_made`, `high_missed`, `low_made`, `low_missed` | balls in this cycle | count |
| `defended` | the robot was defended in this cycle. Teleop only | 0, 1 |

The places are zones, not measured positions. To draw them on the field, use the tarmacs, fenders and launch pads in [season.json](season.json).

### pit_wildstang.csv

What teams told the pit scouts about their robots. The form changed between events, so many columns exist only for some of them.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team` | where and who | |
| `weight_lb` | weight | pounds |
| `length_in`, `width_in`, `start_height_in`, `max_height_in` | size. `max_height_in` has only one value | inches |
| `drivetrain` | type of drive | `swerve`, `tank`, `west_coast`, `mecanum`, `omni`, `other` |
| `drive_motor_count`, `drive_motor_type` | drive motors. Not at `2022ilpe` | count; `falcon`, `neo`, `cim`, `other` |
| `floor_pickup` | can pick up cargo from the floor | 0, 1 |
| `terminal_intake`, `shooter_type` | takes cargo from the terminal; kind of shooter. Only `2022ilpe` | 0, 1; `flywheel`, `linear`, `other`, `none` |
| `color_sorting`, `turret` | sorts cargo by colour; has a turret. Only Newton | 0, 1 |
| `high_goal`, `low_goal`, `fender_shot`, `tarmac_shot`, `launch_pad_shot` | what the team says it can do. Not at `2022ilpe` | 0, 1 |
| `climb_capability` | highest rung the team says it can reach | `none`, `low`, `mid`, `high`, `traversal` |

### scouting_avenger7451.csv

One row per form. The team published number codes, which are written out as words here. Not every robot was scouted in every match. The team does not say how the forms were collected.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team` | as the scout typed them | |
| `alliance`, `station` | added from the official schedule. Empty if the team did not play that match | `red`, `blue`; 1 to 3 |
| `team_matches_schedule` | 1 if the team really played that match | 0, 1 |
| `entry` | 2 marks a second form for the same robot and match | 1, 2 |
| `taxi` | left the tarmac in auto | 0, 1 |
| `auto_cargo` | balls scored in auto. The hub level was not recorded | balls |
| `teleop_low_made`, `teleop_high_made` | balls in the lower and upper hub in teleop | balls |
| `climb` | rung reached | `none`, `low`, `mid`, `high`, `traversal` |
| `failure` | a tick called "failures" on the form. The team does not explain it. It fits a robot that broke down: these robots average 2 teleop cargo points, the others 7 | 0, 1 |
| `teleop_cargo_points`, `climb_points` | calculated from the columns above with the official values | points |

## Official files

`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

These columns exist only in 2022. In `matches.csv` they are alliance totals. In `teams.csv` and `season_teams.csv` the same names with `_epa` at the end are the part one robot adds per match.

| Column | Meaning | Worth |
|---|---|---|
| `auto_taxi_points` | points for robots that left their tarmac in auto | already points: 2 per robot |
| `auto_cargo_lower` | balls in the lower hub in auto | 2 points per ball |
| `auto_cargo_upper` | balls in the upper hub in auto | 4 points per ball |
| `teleop_cargo_lower` | balls in the lower hub in teleop | 1 point per ball |
| `teleop_cargo_upper` | balls in the upper hub in teleop | 2 points per ball |
| `hangar_points` | points for climbing, always the same as `endgame` | already points: low 4, mid 6, high 10, traversal 15 per robot |

The two bonus columns, only in qualification matches:

- `rp1` is the cargo bonus: 20 balls in the hub, or 18 if at least 5 of them were scored in auto (a quintet).
- `rp2` is the hangar bonus: at least 16 hangar points.

A win is worth 2 ranking points and a tie 1.

## Watch out

- `rp1` and `rp2` are always 0 in playoff matches, because there are no bonuses there. Use only `level` = `qm` for bonus rates.
- Four alliances have a score of 0 and empty score parts: `2022gadal` qm11 and sf2m2 red, `2022gacmp` qf4m1 red, `2022new` qf3m1 blue. Drop them from averages.
- In `2022gadal` qm39 the blue ball counts give one point more than the official teleop score.
- Einstein (`2022cmptx`) played a round robin, `sf1m1` to `sf1m15`, and then a final. It has no qualification matches and no ranks.
- The draft order (`pick` 1 and 2) is filled in only for `2022iscmp`. At the other events only the captains have a `pick` (0), but `alliance` shows which team played in which alliance.
- Official auto cargo includes balls thrown by human players. Scouts count robots, so small gaps in auto are normal.
- An opponent's touch can give a robot 15 climb points without a climb. Then `official_climb` and `climb` differ.
- WildStang: 16 rows have 5 or more `auto_cycles`. The scout probably stayed on the auto page in teleop. The worst is `2022ilpe` qm11, team 1756, with 15.
- WildStang: 23 rows are completely blank. The robot may have been missing, or the form was not used.
- WildStang: one robot is missing in each of `2022ilch` qm11, qm12 and qm13, always on the red side.
- WildStang: `auto_start` is empty in 39 Newton rows and `slowed_by_defense` in 3.
- Cycles: 220 have no shot, 63 have more than two balls (several trips entered as one), and 65 list both hubs.
- Cycles: `tarmac` was the default place, so some tarmac rows only mean that nobody changed it.
- Pit: 18 of the 38 teams at `2022ilpe` have no measurements and only default answers. Read `none` and 0 there as "unknown". 26 of 47 teams at `2022ilch` have no measurements either.
- Pit: some values are impossible and were left as entered, such as a start height of -48 in (648, `2022ilpe`), a weight of 150 lb (8122, `2022ilpe`), a width of 270 in (2054, Newton) and 84 drive motors (3630, Newton).
- Avenger 7451: keep only `team_matches_schedule` = 1. In the other 17 rows the match or team number is a typing mistake.
- Avenger 7451: keep only `entry` = 1, or average both. 21 robot-matches have two forms.
- Avenger 7451: blanks were turned into 0 before the files were published, so a 0 can also mean "not filled in".
- Avenger 7451: accuracy cannot be calculated, because misses were not recorded.

## How close is the scouting to the real scores?

The table uses only alliances with all three robots scouted. A percentage is the scouted total divided by the official total. 100% means that they agree on average.

| Team, event | Alliances | All cargo | Average miss | Auto cargo | Teleop upper hub | Teleop lower hub | Taxi | Climb points |
|---|---|---|---|---|---|---|---|---|
| 111, `2022ilpe` | 140 | 96.0% | 2.0 | 106.3% | 96.5% | 82.2% | 98.9% | 97.0% |
| 111, `2022ilch` | 155 | 91.3% | 2.2 | 93.7% | 94.2% | 75.1% | 101.4% | 99.8% |
| 111, `2022new` | 254 | 90.2% | 3.6 | 104.5% | 88.3% | 74.2% | 95.1% | 97.0% |
| 7451, `2022gacar` | 26 | 93.8% | 1.5 | 91.2% | 98.1% | 81.4% | 105.9% | 96.2% |
| 7451, `2022gadal` | 65 | 94.8% | 1.6 | 81.2% | 104.6% | 83.6% | 105.2% | 101.6% |
| 7451, `2022gacmp` | 40 | 95.3% | 3.0 | 98.1% | 95.8% | 88.9% | 96.1% | 95.5% |

"Average miss" is the number of balls per alliance and match.

- Lower-hub balls are missed most, at every event.
- Newton was fast, and scouts lost the most balls there. Compare Newton robots with each other, not with official totals.
- WildStang's climb points are exactly the official alliance total in 76% (`2022ilpe`), 81% (`2022ilch`) and 82% (`2022new`) of alliances.
- For single robots, the scouted rung is the official one in 274 of 300 cases at `2022ilpe` and 438 of 471 at `2022ilch`, with `failed` counted as no climb. Taxi agrees in 267 of 300 and 445 of 471.
- Two Avenger 7451 scouts on the same robot (21 cases) agree on the climb 20 times, on lower-hub balls 19 times, and on upper-hub balls 13 times, or 17 times within one ball.

## Credit and licence

| File | Team | Link | Licence |
|---|---|---|---|
| `scouting_wildstang.csv`, `cycles_wildstang.csv`, `pit_wildstang.csv` | FRC 111 WildStang | [2022_scouting_data](https://github.com/wildstang/2022_scouting_data) | MIT, Copyright (c) 2022 WildStang Robotics |
| `scouting_avenger7451.csv` | FRC 7451 AvengerRobotics | [Match-Scouting-Data](https://github.com/7451AvengerRobotics/Match-Scouting-Data) | CC0 1.0 (public domain) |

- **WildStang files:** if you copy them or a large part of them, you must keep the copyright line and the licence text. Both are in [wildstang111-2022.txt](../../docs/licenses/wildstang111-2022.txt).
- **Avenger 7451 file:** you do not have to do anything. Naming the team is a fair thank-you.
- **Changes made here:** the teams' files were turned into tables. Codes became words, `alliance` and `station` were added, points were calculated, and official climb and taxi results were put next to the scouted ones. Scout ids and comments were left out.
- **Official files:** the credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).
