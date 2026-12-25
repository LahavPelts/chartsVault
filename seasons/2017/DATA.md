# 2017 FIRST STEAMWORKS: the data

The scouting covers one event, the Los Angeles Regional (`2017calb`): 317 robot-matches from qualification matches 1 to 56, with all 60 teams. The scouts were most likely FRC 4201, the Vitruvian Bots. The official results cover six events, including this one.

The rules, points and field shapes are in [season.json](season.json).

## Files

| File | One row is | Rows | Comes from |
|---|---|---|---|
| `scouting_calb4201.csv` | one robot in one qualification match | 317 | most likely FRC 4201 |
| `pit_calb4201.csv` | one team at the event | 60 | most likely FRC 4201 |
| `matches.csv` | one alliance in one match | 892 | official results |
| `teams.csv` | one team at one event | 248 | official results |
| `season_matches.csv` | one match, anywhere in the world | 15,424 | official results |
| `season_teams.csv` | one team's whole season | 3,331 | official results |
| `events.csv` | one event | 163 | official results |
| `epa_history.csv` | one team after one match | 9,786 | official results |

The events in `matches.csv` and `teams.csv`:

| Code | Event | Week | Teams | Scouted |
|---|---|---|---|---|
| `2017isde1` | Israel District Event 1 | 1 | 35 | no |
| `2017calb` | Los Angeles Regional | 4 | 60 | 56 of 90 qualification matches |
| `2017iscmp` | Israel District Championship | 4 | 45 | no |
| `2017cars` | Carson Division, Championship | 8 | 68 | no |
| `2017cmptx` | Einstein, Houston | 8 | 20 | no |
| `2017cmpmo` | Einstein, St. Louis | 8 | 20 | no |

To join scouting with official results, use `event`, `match` and `alliance`. For a team, use `event` and `team`. Yes/no columns are 1 and 0.

## Scouting files

### scouting_calb4201.csv

One row per robot and match. Scouts filled it in with an app made by the team. Each team has 4 to 6 rows, and 17 scouts took part. The team numbers and driver stations match the official schedule in all 317 rows. No cell is empty.

| Column | Meaning | Values |
|---|---|---|
| `event`, `match`, `team` | where, when and who | `2017calb`, `qm12`, `4201` |
| `match_number` | the match as a number, for sorting | 1 to 56 |
| `alliance`, `station` | colour and driver station | `red`, `blue`; 1 to 3 |
| `scouter` | code for the scout | `S01` to `S17` |
| `start_position` | where the robot started | `boiler_side`, `center`, `loading_side` |
| `auto_cross` | crossed the base line in auto. Often not ticked, see "Watch out" | 0, 1 |
| `auto_gear` | delivered a gear in auto | 0, 1 |
| `auto_kpa` | steam pressure made in auto. 1 kPa is 1 point | 0 to 17; 298 rows are 0 |
| `teleop_gears` | gears delivered in teleop, without the auto gear | 0 to 7 |
| `teleop_kpa_suspect` | meant to be teleop pressure, but faulty. Do not use it | 0 to 17 |
| `action_count` | number of actions. The team did not explain what counts | 0 to 8 |
| `climb` | climbed successfully | 0, 1 |
| `good_flag` | the app called it "Good" and gave no definition. It looks like a scout's thumbs up | 0, 1 |
| `fouls` | the scout noted a foul | 0, 1; 8 rows are 1 |

All gears of a robot in a match: `teleop_gears + auto_gear`.

### pit_calb4201.csv

One row per team. Only the gear intake was scouted. The ratings were calculated from official scores.

| Column | Meaning | Values |
|---|---|---|
| `event`, `team` | where and who | `2017calb`, `4201` |
| `ground_gear_intake` | can pick up gears from the floor | 0 (44 teams), 1 (16 teams) |
| `tba_opr`, `tba_dpr`, `tba_ccwm` | ratings from The Blue Alliance after all qualification matches. They equal `opr`, `dpr` and `ccwm` in `teams.csv` | points |

## Official files

`matches.csv`, `teams.csv`, `season_teams.csv`, `season_matches.csv`, `events.csv` and `epa_history.csv` have the same shared columns in every season. They are described in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md).

In 2017, `rp1` is the rotor ranking point (all four rotors) and `rp2` is the pressure ranking point (40 kPa).

These columns of `matches.csv` belong to this season only. Each value is for the whole alliance. The `*_epa` columns in `teams.csv` are the same things per robot.

| Column | Meaning | Worth |
|---|---|---|
| `auto_mobility_points` | points for crossing the base line | already points, 5 per robot |
| `auto_fuel_low` | balls in the low goal in auto | 3 balls make 1 kPa, 1 point |
| `auto_fuel_high` | balls in the high goal in auto | 1 ball makes 1 kPa, 1 point |
| `auto_rotor_points` | points for rotors started in auto | already points, 60 per rotor |
| `teleop_fuel_low` | balls in the low goal in teleop | 9 balls make 1 kPa, 1 point |
| `teleop_fuel_high` | balls in the high goal in teleop | 3 balls make 1 kPa, 1 point |
| `teleop_rotor_points` | points for rotors started in teleop | already points, 40 per rotor |
| `takeoff_points` | points for climbing | already points, 50 per robot |
| `kpa` | total pressure of the match, in whole kPa | 1 point each |
| `gears` | the fewest gears the turning rotors need: 1, 3, 7 or 13 | no points of its own |
| `playoff_bonus` | playoffs only: 20 for 40 kPa, plus 100 for four rotors | already points |

- Pressure in kPa = `auto_fuel_high` + `auto_fuel_low` / 3 + `teleop_fuel_high` / 3 + `teleop_fuel_low` / 9, rounded down.
- Rotors turning = `auto_rotor_points` / 60 + `teleop_rotor_points` / 40.
- `gears_opr` in `teams.csv` splits the `gears` column between the three robots, in the same way as OPR.

These rules rebuild the score exactly in all 892 rows of `matches.csv`.

## Watch out

- Do not chart `teleop_kpa_suspect`. It repeats `auto_kpa` in 316 of 317 rows.
- There is no scouted teleop fuel. Use the official fuel columns for the alliance.
- `auto_cross` runs very low. Use the official `auto_mobility_points` instead.
- `action_count` and `good_flag` have no definition. Do not build a ranking on them.
- Scouts used `good_flag` very differently: S03 never in 31 rows, S08 in 10 of 19.
- The scouting stops after match 56 of 90, so it misses the end of qualification and the playoffs.
- Only 38 of the 56 matches have all six robots. Check for three rows before you add up an alliance.
- 4 to 6 matches per team is a small sample. One bad match moves an average a lot.
- Scouted gears can be higher than `gears`, because `gears` counts only what the rotors needed. Extra gears do not show there.
- One reserve gear waits on the airship. Robots need to deliver only 0, 2, 6 and 12 gears for one, two, three and four rotors.
- `kpa` already contains the four fuel columns. Do not add both.
- Do not compare raw scores of qualification and playoffs. Remove `foul` and `playoff_bonus` first.
- In the two Einstein events, `sf` rows are round-robin matches. Teams there have no rank, no OPR and an `rps` of 0.
- Scores grew a lot during the season. Compare events from the same week.
- `epa_history.csv` has no auto and teleop parts this season.

## How close is the scouting to the real scores?

The table uses the 93 alliances with all three robots scouted.

| What | Result |
|---|---|
| Climbs | the same number in 81 of 93, never off by more than one. 94 scouted, 98 official |
| Gears | the scouted total fits the number of rotors in 74 of 93. It is too low in 8 and higher than expected in 11 |
| Auto gear | agrees with "a rotor started in auto" in 73 of 93. In 16 a gear was noted but no rotor started in time, in 4 it was the other way round |
| Auto pressure | within 1 kPa in 82 of 93. 93 kPa scouted, 98 official |
| Base line | the same number in only 20 of 93. 109 scouted, 229 official |

- Climbs are the most reliable column.
- "Too low" for gears was by one gear in 6 of the 8 cases.
- "Higher than expected" can be a miscount, or gears that never reached a rotor.
- 41 of the 54 robots with an auto gear have no tick for the base line. Counting either tick raises the match from 20 to 36 of 93.

## Credit and licence

| File | Team | Link | Permission |
|---|---|---|---|
| `scouting_calb4201.csv`, `pit_calb4201.csv` | most likely FRC 4201, the Vitruvian Bots | [Tableau for FRC applications, post 5](https://www.chiefdelphi.com/t/tableau-for-frc-applications/366331/5) | no formal licence. A copy of the workbook with the data was offered in public to anyone interested |

- **The team:** the post does not name the team. The author uses 4201 in an example in the same thread, and the app in the workbook is named after the Vitruvian Bots.
- **If you use the scouting files:** credit the team and link to the post. There is no licence, so ask before you use the data for anything other than FRC and learning.
- **Changes made here:** the workbook was turned into tables. Scout names became codes. Photo links and empty note columns were removed. One row without any values (691 in `qm1`) was left out. The numbers are as the scouts entered them.
- **Official files:** rotors started in auto are counted as 60 auto points, as in the rules, and three rotors as 7 gears. The published data splits the 60 points between auto and teleop and says 9 gears. Credits are in [OFFICIAL-DATA.md](../../docs/OFFICIAL-DATA.md) and [DATA-SOURCES.md](../../docs/DATA-SOURCES.md).
