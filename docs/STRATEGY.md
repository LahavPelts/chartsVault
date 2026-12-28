# The Strategy page

[strategy.html](../strategy.html) answers three questions for every season in the vault:

- **How good is a team?** Its place, its strong and weak points, and how steady it is. Every match, its season and its robot are behind the tabs.
- **What makes a robot good?** The best robots, what they have in common, and two or three robots next to each other.
- **Can we trust our scouting?** Five checks, each with a verdict: good, check, problem or not known.

All calculations are in [strategy/measures.js](../strategy/measures.js). They know nothing about a game. What the columns of one season mean is written in one small file, such as [strategy/seasons/2023.js](../strategy/seasons/2023.js).

## Add your season

1. Put your files in `seasons/<year>/data/`. You need `matches.csv` and `teams.csv` ([columns](OFFICIAL-DATA.md)), your scouting file, and a pit file if you have one.
2. Copy `strategy/seasons/2023.js` and change it (see below).
3. Add the year to the list in `strategy/index.js`.
4. Run `npm test`. It reads every row of the new season and says what does not fit.

## What a season file says

| Key | Meaning |
|---|---|
| `scouting` | One entry per scouting file: `id`, `by` (who scouted), `file`, and `sheet(row)`, which turns a row into a sheet |
| `fields` | The numbers on a sheet worth checking: `key`, `label`, `most` (more than this in one match is not possible for one robot), `step` (size of a normal difference, 1 if left out). Exactly one has `main: true`: the number used to compare scouts |
| `checks` | Numbers that also exist in the official results of an alliance: `key`, `label`, `official(matchRow)`, and `step` |
| `parts` | Columns of `teams.csv` that explain a rating: `key`, `label`, `unit` |
| `pits` | One entry per pit file: `by`, `file`, `robot(row)`, which returns facts named as in `design` |
| `observed(rows)` | Facts a scout saw, from all matches of one robot. Optional |
| `design` | The facts about a robot: `key`, `label`, `group` (`Drive`, `Size`, `Intake`, `Scoring`, `Climb`), `type` (`choice`, `yes` with 1 or 0, `number`), `unit`. The page draws the robot from `length` and `width`, or `lengthBumpers` and `widthBumpers` if the size includes bumpers |
| `unit` | What `auto`, `teleop` and `endgame` count, if it is not points (2018 counts cubes) |
| `notes` | Sentences the reader must know, such as points that no scout counted |

A sheet has these parts. Write `null` when the file does not say it, never 0 or `false`:

| Key | Meaning |
|---|---|
| `event`, `match`, `team`, `alliance`, `scout` | Who and when. `match` as in `matches.csv` (`qm12`). `scout` only if the file names scouts |
| `auto`, `teleop`, `endgame` | Points this robot scored itself, by the rules of the season |
| `n` | Counts, with the keys used in `fields` and `checks` |
| `trouble` | A list of what went wrong (`['broke down']`), empty if nothing did, `null` if the file has no such column |
| `noShow`, `defense` | `true`, `false` or `null` |
| `unsure` | `true` if the scout said so |

## How the numbers are made

- **Several sheets for one robot.** They become one: numbers are averaged, and yes or no needs at least half of the sheets.
- **Rating.** EPA from [Statbotics](https://www.statbotics.io), or OPR in 2024. "Better than 80% of the field" compares robots at the same event.
- **Why.** Each part of the rating is compared with the average of the event, measured in standard deviations, and the biggest advantages come first.
- **Consistency.** Standard deviation divided by average, so a small number is steady. It needs at least three matches.
- **Reliability.** Matches with trouble divided by scouted matches, with a 95% range (Wilson).
- **Defense.** What the opponents scored without foul points, minus what was predicted for them, corrected for the average of the event. It is shown for all matches, and separately for the matches where a scout saw this robot defend. Two partners were on the field too, so read it as a hint.
- **Trend.** The first half of the matches against the second half.
- **Design.** Robots from different events are put on one scale: 0 is the average of their event and +1 is one standard deviation better. The page shows what goes together. It cannot show what caused it: strong teams choose modern parts and also practise more.
- **Trust in a robot's average.** High: enough matches, the 95% range is within 25% of the average, and at most one sheet in ten looks odd. Medium: within 50%. Low: wider, or fewer matches than you asked for. None: fewer than three.
- **Odd sheets.** Impossible ones (a robot that did not play, far more than any robot scores, points for an absent robot) and unlikely ones (far from this robot's other matches, two scouts who disagree, an alliance that does not add up to the official result). An odd sheet can still be right: look at the video.
- **Scouts.** "Too many or few" says how much a scout counts too many (+) or too few (−). It is estimated from the alliances they worked on, together with two others, so it needs many matches.
- **Verdicts.** *Missing:* good up to 2% missing sheets, check up to 10%. *Numbers:* good if scouts are off by at most 15% of what an alliance has and count at most 5% too many or too few in total, check up to 30% and 12%. *Strange entries:* good up to 1% of the sheets, check up to 5%, a problem if more than 1% cannot be true. *Watched enough:* good if at most 2% of the robots have too few matches, check up to 15%. *Agreement:* good if 80% of the pairs are close, check from 60%. Close means within 30% of what a usual robot has, and fewer than 20 pairs is not enough to say.
