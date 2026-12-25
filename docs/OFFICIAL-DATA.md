# The official files

Every season folder has the same official files with the same column names, so a chart made for 2019 runs on 2025 after changing one line. Only the scoring columns at the end differ, because the games differ. Those are explained in each season's `DATA.md`.

An empty cell always means "not known", never zero.

| File | One row is | Which events |
|---|---|---|
| `matches.csv` | one alliance in one match, so two rows per match | the season's featured events |
| `teams.csv` | one team at one event | the same featured events |
| `season_matches.csv` | one match, both alliances side by side | the whole world, the whole season |
| `season_teams.csv` | one team's whole season | the whole world |
| `events.csv` | one event | the whole season |
| `epa_history.csv` | one team after one match | teams from the featured events (no file for 2024) |

## matches.csv

| Column | Meaning |
|---|---|
| `event` | Event code: year plus event, such as `2019iscmp` |
| `match` | `qm12` is qualification match 12, `qf2m1` quarter-final 2 match 1, `sf13m1` a match of the double-elimination bracket used since 2023, `f1m2` the second final |
| `level`, `set`, `num` | The same name split up: `qm`, `ef`, `qf`, `sf` or `f`, then the set and the match number |
| `time` | When it was played, in seconds since 1 January 1970 (UTC). `new Date(time * 1000)` in JavaScript, `pd.to_datetime(time, unit='s')` in Python |
| `week` | Competition week. 8 is the championship |
| `alliance` | `red` or `blue` |
| `team1`, `team2`, `team3` | The three robots on the field |
| `score`, `opp_score` | Final score of this alliance and of the other one |
| `result` | `W`, `L` or `T` |
| `auto`, `teleop`, `endgame`, `foul` | Points per part. They always add up in qualification matches: score = auto + teleop + endgame + foul. Two exceptions: 2017 playoffs also have `playoff_bonus`, and 2016 playoff scores contain 20 points for a breach and 25 for a capture that have no column of their own |
| `rp1`, `rp2` (`rp3` since 2025) | 1 if the alliance earned that bonus ranking point. Which bonus it is depends on the season |
| `pred_score` | Score predicted before the match from the robots' ratings |
| `win_prob` | Predicted chance that this alliance wins, 0 to 1 |
| everything after that | This season's scoring parts, see the season's `DATA.md` |

An alliance with a score of 0 and points in its parts was disqualified. Drop those rows from averages.

## teams.csv

| Column | Meaning |
|---|---|
| `event`, `team`, `name`, `country`, `state`, `rookie_year` | Who and where |
| `rank`, `rps` | Final qualification rank and total ranking points from qualification matches (not in 2024). Rankings use the average, so divide `rps` by `matches` |
| `alliance`, `captain`, `pick` | Playoff alliance number. `pick` is 0 for the captain, 1 for the first pick, 2 for the second (and 3 for the backup robot at the Championship). Empty if the team was not picked |
| `matches`, `qual_w`, `qual_l`, `qual_t` | Qualification matches and the record |
| `opr`, `dpr`, `ccwm` | See below |
| `auto_opr`, `teleop_opr`, `endgame_opr` | OPR for each part of the match |
| `epa`, `epa_sd`, `epa_start` | EPA at the end of the event, its uncertainty, and EPA when the event began (not in 2024) |
| `auto_epa`, `teleop_epa`, `endgame_epa`, `rp1_epa`, `rp2_epa` | EPA split into parts |
| the other `*_epa` columns | How much this robot adds to each scoring part per match |

**OPR** (offensive power rating) splits every alliance score between its three robots so that the sums fit all matches as well as possible. It is this robot's share of the points. **DPR** does the same with the points the opponents scored, and **CCWM** is OPR minus DPR. All three were calculated from the qualification scores in `matches.csv`; the [data guide](../guide/README.md) shows how.

**EPA** (expected points added) starts from last season and moves a little after every match, depending on whether the alliance did better or worse than expected. It is calculated by [Statbotics](https://www.statbotics.io). Because it learns match by match, it is usually better than OPR early in an event.

## season_matches.csv

`event`, `week`, `level`, `match`, then `red`, `blue` (final scores), `red_auto`, `blue_auto`, `red_teleop`, `blue_teleop`, `red_endgame`, `blue_endgame`, and up to 2023 `red_win_prob`.

Up to 2023, a few matches each season (11 to 83) have an auto score for only one of the two alliances. Drop them before you subtract one from the other, because JavaScript treats a blank as 0.

In 2026, 187 of 36,522 alliance scores have no teleop and endgame because the published parts contradict each other.

## season_teams.csv

`team`, `name`, `country`, `state`, `district`, `rookie_year`, the season's final ratings (`epa`, its parts, and `epa_max`, the highest point it reached), the full record in `wins`, `losses`, `ties`, and `norm_epa`: the rating moved to one scale for all years, where 1500 is an average team. Use `norm_epa` to compare a team across seasons.

2024 has OPR instead of EPA, taken from the team's best event (`best_event`).

## events.csv

`event`, `name`, `country`, `state`, `district`, `type` (`regional`, `district`, `district_cmp`, `champs_div`, `einstein`), `week`, `start`, `teams`, `matches`, `score_mean`, `score_median`, `score_max`, and the strength of the field: `epa_max`, `epa_top8`, `epa_top24`, `epa_mean`, `epa_sd`.

## epa_history.csv

`team`, `event`, `week`, `match`, `seq` (1 is the team's first match of the season), `alliance`, and the team's `epa` after that match, with its parts. The rating a team arrives with is `epa_start` in `teams.csv`.

In 2025 and 2026 the file only has the events in `matches.csv`, so `seq` counts those matches and other events of a team are missing in between.

## Where it comes from

Scores, line-ups and ratings come from [Statbotics](https://www.statbotics.io), which reads the official results published by FIRST through [The Blue Alliance](https://www.thebluealliance.com). Draft order comes from The Blue Alliance. Full credits and licences are in [DATA-SOURCES.md](DATA-SOURCES.md).
