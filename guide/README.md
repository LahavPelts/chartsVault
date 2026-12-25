# Work with data

A chart is only as good as the table behind it. These 49 short recipes take real scouting files from a mess to a table you can draw. Each one is a small function, in JavaScript and in Python, and both give the same answer.

- All functions: [recipes.js](recipes.js) and [recipes.py](recipes.py)
- On the website, "Work with data" runs every recipe live in your browser
- To run the Python ones: `pip install pandas numpy`, then `python -c "import sys; sys.path.insert(0, 'guide'); import recipes as r; print(r.pick_list(r.load('2024/scouting_wildstang')))"` from the main folder

**Look before you chart**: [See what is in a file](#see-what-is-in-a-file), [Decide if a blank means zero](#decide-if-a-blank-means-zero), [Turn a timestamp into a day and a clock](#turn-a-timestamp-into-a-day-and-a-clock)

**Clean**: [Find robots that were scouted twice](#find-robots-that-were-scouted-twice), [Catch wrong team numbers](#catch-wrong-team-numbers), [Turn words into numbers](#turn-words-into-numbers), [Drop impossible numbers](#drop-impossible-numbers), [Flag unusual numbers](#flag-unusual-numbers)

**Change the shape**: [Keep the rows and columns you need](#keep-the-rows-and-columns-you-need), [Turn counts into points](#turn-counts-into-points), [Wide to long: one row per bar](#wide-to-long-one-row-per-bar), [Long to wide: count into a grid](#long-to-wide-count-into-a-grid), [A robot-by-match table](#a-robot-by-match-table), [From alliances to robots](#from-alliances-to-robots)

**Combine files**: [Add names and ratings](#add-names-and-ratings), [Compare scouting with the official count](#compare-scouting-with-the-official-count), [Which pairs scored well together](#which-pairs-scored-well-together), [Follow teams across seasons](#follow-teams-across-seasons)

**Summarise each robot**: [One line per robot](#one-line-per-robot), [Floor, ceiling and spread](#floor-ceiling-and-spread), [A success rate you can trust](#a-success-rate-you-can-trust), [Let recent matches count more](#let-recent-matches-count-more), [Rolling average and trend](#rolling-average-and-trend), [Share of the alliance’s work](#share-of-the-alliances-work)

**Compare fairly**: [Percentiles](#percentiles), [Standard scores](#standard-scores), [A weighted pick list](#a-weighted-pick-list), [Rebuild the official ranking](#rebuild-the-official-ranking), [When you have only three matches](#when-you-have-only-three-matches), [Compare robots from different events](#compare-robots-from-different-events)

**Prepare numbers for drawing**: [Bins for a histogram](#bins-for-a-histogram), [A smooth curve instead of bars](#a-smooth-curve-instead-of-bars), [The five numbers of a box plot](#the-five-numbers-of-a-box-plot), [Put both alliances on one side of the field](#put-both-alliances-on-one-side-of-the-field)

**Rate robots**: [OPR from the scores](#opr-from-the-scores), [OPR for any column](#opr-for-any-column), [Elo from wins and losses](#elo-from-wins-and-losses), [Who had a lucky schedule](#who-had-a-lucky-schedule)

**Predict**: [The chance to win a match](#the-chance-to-win-a-match), [Play the rest of the event 2,000 times](#play-the-rest-of-the-event-2000-times), [Is a 70% chance really 70%?](#is-a-70-chance-really-70)

**Find patterns**: [Which skills go together](#which-skills-go-together), [What is one action worth?](#what-is-one-action-worth), [Sort robots into types](#sort-robots-into-types), [Find the robots most like this one](#find-the-robots-most-like-this-one)

**Check the scouts**: [How far off is each scout?](#how-far-off-is-each-scout), [Do two scouts see the same thing?](#do-two-scouts-see-the-same-thing)

**Bring data in, send it out**: [Load a new season from The Blue Alliance](#load-a-new-season-from-the-blue-alliance), [Save your table](#save-your-table)

## Look before you chart

Ten minutes with a new file saves an hour of confusion later.

### See what is in a file

One line per column: how much is missing, how many different values there are, and the lowest, middle and highest number. Do this first with every new file.

**Watch out.** A highest value far above the middle is either a great robot or a typing mistake. Look at that row before you decide.

```js
export function describeColumns({ scouting }) {
  return Object.keys(scouting[0]).map((column) => {
    const known = scouting.map((r) => r[column]).filter((v) => v !== null)
    const numbers = known.length > 0 && known.every((v) => typeof v === 'number')
    return {
      column, blank: scouting.length - known.length, different: new Set(known).size,
      lowest: numbers ? min(known) : null, middle: numbers ? median(known) : null, highest: numbers ? max(known) : null,
    }
  })
}
```

<details><summary>The same in Python</summary>

```python
def describe_columns(scouting):
    numbers = scouting.select_dtypes('number')
    out = pd.DataFrame({
        'blank': scouting.isna().sum(), 'different': scouting.nunique(),
        'lowest': numbers.min(), 'middle': numbers.median(), 'highest': numbers.max(),
    })
    return out.reindex(scouting.columns).rename_axis('column').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| column | blank | different | lowest | middle | highest |
|---|---:|---:|---:|---:|---:|
| event | 0 | 3 |  |  |  |
| match | 0 | 125 |  |  |  |
| match_number | 0 | 125 | 1 | 46 | 125 |
| alliance | 0 | 2 |  |  |  |
| station | 0 | 3 | 1 | 2 | 3 |

The first 5 of 46 rows.

### Decide if a blank means zero

Some scouts leave a box empty when nothing happened, others when they did not see. Skipping the blanks and counting them as zero give very different averages.

**Watch out.** There is no right answer in the numbers alone. Ask the scouts, write the rule on the form, and use the same rule everywhere.

```js
export function blankOrZero({ scouting }) {
  const rows = scouting.filter((r) => r.on_schedule === 1 && r.entry === 1)
  return summarise(rows, 'event', {
    reports: (g) => g.length,
    blank: (g) => g.filter((r) => r.cubes_exchange === null).length,
    blanks_skipped: (g) => mean(g.map((r) => r.cubes_exchange)),
    blanks_as_zero: (g) => mean(g.map((r) => r.cubes_exchange ?? 0)),
  })
}
```

<details><summary>The same in Python</summary>

```python
def blank_or_zero(scouting):
    rows = scouting[(scouting.on_schedule == 1) & (scouting.entry == 1)]
    return rows.groupby('event', sort=False).cubes_exchange.agg(
        reports='size',
        blank=lambda s: s.isna().sum(),
        blanks_skipped='mean',
        blanks_as_zero=lambda s: s.fillna(0).mean(),
    ).reset_index()
```

</details>

Result, from 2018 [scouting_spartronics4915.csv](../seasons/2018/data/scouting_spartronics4915.csv):

| event | reports | blank | blanks_skipped | blanks_as_zero |
|---|---:|---:|---:|---:|
| 2018wamou | 423 | 200 | 2.26 | 1.191 |
| 2018wasno | 384 | 0 | 1.667 | 1.667 |

### Turn a timestamp into a day and a clock

Match times are stored as seconds since 1970, in UTC. Add the hours of the event’s time zone, then cut the text into a date and a time.

**Watch out.** Forget the time zone and the evening matches land on the wrong day.

```js
export function matchDays({ matches }) {
  const HOURS = 2 // Israel in March is 2 hours ahead of UTC
  const rows = matches.filter((r) => r.event === '2025iscmp' && r.alliance === 'red').map((r) => {
    const local = new Date((r.time + HOURS * 3600) * 1000).toISOString() // 2025-03-26T10:00:00.000Z
    return { match: r.match, day: local.slice(0, 10), clock: local.slice(11, 16), time: r.time }
  })
  return summarise(sortBy(rows, 'time'), 'day', { matches: (g) => g.length, first: (g) => g[0].clock, last: (g) => g.at(-1).clock })
}
```

<details><summary>The same in Python</summary>

```python
def match_days(matches):
    HOURS = 2  # Israel in March is 2 hours ahead of UTC
    rows = matches[(matches.event == '2025iscmp') & (matches.alliance == 'red')]
    local = pd.to_datetime(rows.time + HOURS * 3600, unit='s')
    rows = rows.assign(day=local.dt.strftime('%Y-%m-%d'), clock=local.dt.strftime('%H:%M'))
    return rows.groupby('day').clock.agg(matches='size', first='min', last='max').reset_index()
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| day | matches | first | last |
|---|---:|---|---|
| 2025-03-26 | 54 | 10:00 | 17:53 |
| 2025-03-27 | 37 | 09:00 | 16:51 |

## Clean

Every scouting file has mistakes in it. These files are real, so the mistakes are too.

### Find robots that were scouted twice

If two scouts watched the same robot, that match counts double in every average. Keep the newest report, or take the average of both.

```js
export function repeatReports({ scouting }) {
  const rows = scouting.filter((r) => r.team_matches_schedule === 1)
  const robots = summarise(rows, ['match', 'team'], {
    reports: (g) => g.length,
    newest: (g) => g.at(-1).tele_pieces, // the same as uniqueBy(rows, (r) => `${r.match} ${r.team}`, 'last')
    average: (g) => mean(g.map((r) => r.tele_pieces)),
  })
  return robots.filter((r) => r.reports > 1)
}
```

<details><summary>The same in Python</summary>

```python
def repeat_reports(scouting):
    rows = scouting[scouting.team_matches_schedule == 1]
    robots = rows.groupby(['match', 'team'], sort=False).tele_pieces.agg(
        reports='size',
        newest='last',  # the same as rows.drop_duplicates(['match', 'team'], keep='last')
        average='mean',
    ).reset_index()
    return robots[robots.reports > 1]
```

</details>

Result, from 2023 [scouting_3176.csv](../seasons/2023/data/scouting_3176.csv):

| match | team | reports | newest | average |
|---|---:|---:|---:|---:|
| qm1 | 3147 | 2 | 1 | 1 |
| qm1 | 3940 | 2 | 5 | 4.5 |
| qm1 | 5402 | 2 | 3 | 3 |
| qm2 | 5484 | 2 | 3 | 2 |
| qm2 | 3176 | 2 | 4 | 4 |

The first 5 of 64 rows.

### Catch wrong team numbers

Compare every report with the official line-up. A robot that was not on the field that match is a typing mistake, and the line-up usually shows what was meant.

**Watch out.** Do this during the event. The scout can still correct it ten minutes later, but not next week.

```js
export function wrongTeams({ scouting, matches }) {
  const key = (r) => `${r.event} ${r.match} ${r.team}`
  const played = new Set(robotRows(matches).map(key))
  const lineup = new Map(matches.map((r) => [`${r.event} ${r.match} ${r.alliance}`, [r.team1, r.team2, r.team3]]))
  return scouting.filter((r) => !played.has(key(r))).map((r) => ({
    match: r.match, alliance: r.alliance, written: r.team,
    on_the_field: lineup.get(`${r.event} ${r.match} ${r.alliance}`)?.join(', ') ?? 'no such match',
  }))
}
```

<details><summary>The same in Python</summary>

```python
def robot_rows(matches):
    """One row per robot instead of one per alliance."""
    return matches.melt(id_vars=[c for c in matches if c not in ('team1', 'team2', 'team3')],
                        value_vars=['team1', 'team2', 'team3'], var_name='station', value_name='team')


def wrong_teams(scouting, matches):
    lineup = matches.assign(on_the_field=matches[['team1', 'team2', 'team3']].astype(str).agg(', '.join, axis=1))
    played = robot_rows(matches)[['event', 'match', 'team']].drop_duplicates()
    checked = scouting.merge(played, how='left', indicator='found').merge(
        lineup[['event', 'match', 'alliance', 'on_the_field']], how='left')
    wrong = checked[checked.found == 'left_only'].rename(columns={'team': 'written'})
    return wrong[['match', 'alliance', 'written', 'on_the_field']].fillna({'on_the_field': 'no such match'})
```

</details>

Result, from 2023 [scouting_3176.csv](../seasons/2023/data/scouting_3176.csv), 2023 [matches.csv](../seasons/2023/data/matches.csv):

| match | alliance | written | on_the_field |
|---|---|---:|---|
| qm1 | blue | 3176 | 3147, 868, 3940 |
| qm2 | red | 6596 | 3176, 6956, 1555 |
| qm3 | blue | 910 | 8103, 3865, 328 |
| qm5 | red | 868 | 4982, 3936, 4926 |
| qm8 | red | 9919 | 910, 4926, 9119 |

The first 5 of 16 rows.

### Turn words into numbers

Give each word its points, or turn yes and no into 1 and 0. The average of ones and zeros is a rate: 0.6 means 60% of matches.

```js
export function wordsToNumbers({ scouting }) {
  const POINTS = { climbed: 3, parked: 1, failed_climb: 0, no_attempt: 0 }
  const rows = derive(scouting, { points: (r) => POINTS[r.endgame], climbed: (r) => (r.endgame === 'climbed' ? 1 : 0) })
  return summarise(rows, 'event', {
    robots: (g) => g.length,
    climb_rate: (g) => mean(g.map((r) => r.climbed)), // the average of 0s and 1s is a rate
    endgame_points: (g) => mean(g.map((r) => r.points)),
  })
}
```

<details><summary>The same in Python</summary>

```python
def words_to_numbers(scouting):
    POINTS = {'climbed': 3, 'parked': 1, 'failed_climb': 0, 'no_attempt': 0}
    rows = scouting.assign(points=scouting.endgame.map(POINTS), climbed=scouting.endgame == 'climbed')
    return rows.groupby('event', sort=False).agg(
        robots=('team', 'size'),
        climb_rate=('climbed', 'mean'),  # the average of True and False is a rate
        endgame_points=('points', 'mean'),
    ).reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| event | robots | climb_rate | endgame_points |
|---|---:|---:|---:|
| 2024ilpe | 382 | 0.39 | 1.463 |
| 2024ilch | 504 | 0.442 | 1.585 |
| 2024new | 750 | 0.529 | 1.803 |

### Drop impossible numbers

A cycle cannot be longer than teleop, or shorter than two seconds. Set the limits from the rules of the game, not from what looks nice.

**Watch out.** See how the average moves and the median hardly does. When you cannot clean, use the median.

```js
export function impossibleValues({ cycles }) {
  const SHORTEST = 2, LONGEST = 135 // teleop lasts 135 seconds
  const all = cycles.map((r) => r.cycle_seconds).filter((v) => v !== null)
  const possible = all.filter((v) => v >= SHORTEST && v <= LONGEST)
  return [['every number', all], ['possible ones', possible]]
    .map(([kept, v]) => ({ kept, cycles: v.length, average: mean(v), median: median(v), longest: max(v) }))
}
```

<details><summary>The same in Python</summary>

```python
def impossible_values(cycles):
    SHORTEST, LONGEST = 2, 135  # teleop lasts 135 seconds
    all_cycles = cycles.cycle_seconds.dropna()
    possible = all_cycles[all_cycles.between(SHORTEST, LONGEST)]
    return pd.DataFrame([
        {'kept': name, 'cycles': len(v), 'average': v.mean(), 'median': v.median(), 'longest': v.max()}
        for name, v in [('every number', all_cycles), ('possible ones', possible)]])
```

</details>

Result, from 2023 [cycles_3176.csv](../seasons/2023/data/cycles_3176.csv):

| kept | cycles | average | median | longest |
|---|---:|---:|---:|---:|
| every number | 168 | 25.662 | 20.15 | 507.9 |
| possible ones | 163 | 23.316 | 20.3 | 77.8 |

### Flag unusual numbers

Two common rules. The box rule marks what lies more than 1.5 box lengths outside the middle half. The median rule marks what is more than 3.5 typical steps from the median.

**Watch out.** Unusual is not the same as wrong. Flag it, look at it, and only delete it if you know why.

```js
export function outliers({ scouting }) {
  const v = scouting.map((r) => r.docking_seconds).filter((x) => x !== null)
  const q1 = quantile(v, 0.25), q3 = quantile(v, 0.75), box = 1.5 * (q3 - q1)
  const middle = median(v), spread = mad(v)
  const rows = v.map((seconds) => ({
    seconds,
    box_rule: seconds < q1 - box || seconds > q3 + box,
    median_rule: Math.abs(seconds - middle) > 3.5 * spread,
  }))
  return sortBy(rows.filter((r) => r.box_rule || r.median_rule), 'seconds', 'desc')
}
```

<details><summary>The same in Python</summary>

```python
def outliers(scouting):
    seconds = scouting.docking_seconds.dropna()
    q1, q3 = seconds.quantile([0.25, 0.75])
    box = 1.5 * (q3 - q1)
    middle = seconds.median()
    spread = 1.4826 * (seconds - middle).abs().median()
    rows = pd.DataFrame({
        'seconds': seconds,
        'box_rule': (seconds < q1 - box) | (seconds > q3 + box),
        'median_rule': (seconds - middle).abs() > 3.5 * spread,
    })
    return rows[rows.box_rule | rows.median_rule].sort_values('seconds', ascending=False)
```

</details>

Result, from 2023 [scouting_3176.csv](../seasons/2023/data/scouting_3176.csv):

| seconds | box_rule | median_rule |
|---:|---|---|
| 70.6 | true | true |
| 63.3 | true | true |
| 53.6 | true | true |
| 45.5 | true | true |
| 45.2 | true | true |

## Change the shape

Most chart problems are shape problems: the numbers are right, but the rows are not what the chart needs.

### Keep the rows and columns you need

Filter to one event, take the best eight, keep six columns. Most charts start like this.

```js
export function pickAndSort({ teams }) {
  const event = teams.filter((r) => r.event === '2025iscmp')
  return pick(top(event, 8, 'epa'), ['team', 'name', 'epa', 'auto_epa', 'teleop_epa', 'endgame_epa'])
}
```

<details><summary>The same in Python</summary>

```python
def pick_and_sort(teams):
    event = teams[teams.event == '2025iscmp']
    return event.nlargest(8, 'epa')[['team', 'name', 'epa', 'auto_epa', 'teleop_epa', 'endgame_epa']]
```

</details>

Result, from 2025 [teams.csv](../seasons/2025/data/teams.csv):

| team | name | epa | auto_epa | teleop_epa | endgame_epa |
|---:|---|---:|---:|---:|---:|
| 1690 | Orbit | 102.31 | 29.19 | 63.54 | 9.58 |
| 5990 | TRIGON | 84.29 | 21.06 | 60.4 | 2.83 |
| 2230 | General Angels | 79.56 | 19.12 | 49.24 | 11.2 |
| 2231 | OnyxTronix | 75.7 | 18.98 | 48.02 | 8.7 |
| 3339 | BumbleB | 70.85 | 18.83 | 46.02 | 6 |

The first 5 of 8 rows.

### Turn counts into points

Scouts count pieces, matches are won with points. Write down what each action is worth once, then multiply and add.

**Watch out.** Take the values from the final manual. Some changed in the middle of a season.

```js
export function pointsFromCounts({ scouting }) {
  const WORTH = {
    auto_low: 3, auto_mid_cones: 4, auto_mid_cubes: 4, auto_high_cones: 6, auto_high_cubes: 6,
    tele_low: 2, tele_mid_cones: 3, tele_mid_cubes: 3, tele_high_cones: 5, tele_high_cubes: 5,
  }
  const points = (r) => Object.entries(WORTH).reduce((total, [column, each]) => total + (r[column] ?? 0) * each, 0)
  return pick(derive(scouting, { points }), ['event', 'match', 'team', 'points'])
}
```

<details><summary>The same in Python</summary>

```python
def points_from_counts(scouting):
    WORTH = pd.Series({
        'auto_low': 3, 'auto_mid_cones': 4, 'auto_mid_cubes': 4, 'auto_high_cones': 6, 'auto_high_cubes': 6,
        'tele_low': 2, 'tele_mid_cones': 3, 'tele_mid_cubes': 3, 'tele_high_cones': 5, 'tele_high_cubes': 5,
    })
    points = scouting[WORTH.index].fillna(0) @ WORTH  # every count times its worth, added up
    return scouting.assign(points=points)[['event', 'match', 'team', 'points']]
```

</details>

Result, from 2023 [scouting_wildstang.csv](../seasons/2023/data/scouting_wildstang.csv):

| event | match | team | points |
|---|---|---:|---:|
| 2023ilch | qm1 | 111 | 37 |
| 2023ilch | qm1 | 3110 | 0 |
| 2023ilch | qm1 | 2151 | 0 |
| 2023ilch | qm1 | 8122 | 23 |
| 2023ilch | qm1 | 5934 | 0 |

The first 5 of 1,820 rows.

### Wide to long: one row per bar

A table with the columns low, middle and high is easy to read. Stacked bars, legends and small multiples want one row per value instead.

```js
export function wideToLong({ scouting }) {
  const average = (columns) => (g) => mean(g.map((r) => sum(columns.map((c) => r[c]))))
  const wide = summarise(scouting, 'event', {
    low: average(['tele_low']),
    middle: average(['tele_mid_cones', 'tele_mid_cubes']),
    high: average(['tele_high_cones', 'tele_high_cubes']),
  })
  return pivotLonger(wide, ['low', 'middle', 'high'], { names: 'row', values: 'pieces' })
}
```

<details><summary>The same in Python</summary>

```python
def wide_to_long(scouting):
    wide = scouting.assign(
        low=scouting.tele_low,
        middle=scouting.tele_mid_cones + scouting.tele_mid_cubes,
        high=scouting.tele_high_cones + scouting.tele_high_cubes,
    ).groupby('event', sort=False)[['low', 'middle', 'high']].mean()
    return wide.stack().rename_axis(['event', 'row']).rename('pieces').reset_index()
```

</details>

Result, from 2023 [scouting_wildstang.csv](../seasons/2023/data/scouting_wildstang.csv):

| event | row | pieces |
|---|---|---:|
| 2023ilch | low | 0.573 |
| 2023ilch | middle | 0.441 |
| 2023ilch | high | 1.147 |
| 2023wila | low | 1.302 |
| 2023wila | middle | 0.685 |

The first 5 of 9 rows.

### Long to wide: count into a grid

The other direction. Count each combination, then spread one of the columns out. This is the shape of a heat map, or of a table for the drive team.

```js
export function longToWide({ cycles }) {
  const placed = cycles.filter((r) => ['high', 'mid', 'low'].includes(r.row))
  const counts = summarise(placed, ['row', 'piece'], { placed: (g) => g.length })
  return sortBy(pivotWider(counts, { id: 'row', names: 'piece', values: 'placed', fill: 0 }), 'cone', 'desc')
}
```

<details><summary>The same in Python</summary>

```python
def long_to_wide(cycles):
    placed = cycles[cycles.row.isin(['high', 'mid', 'low'])]
    wide = placed.pivot_table(index='row', columns='piece', aggfunc='size', fill_value=0)
    return wide.sort_values('cone', ascending=False).reset_index()
```

</details>

Result, from 2023 [cycles_wildstang.csv](../seasons/2023/data/cycles_wildstang.csv):

| row | cone | cube |
|---|---:|---:|
| high | 1203 | 687 |
| low | 445 | 852 |
| mid | 379 | 323 |

### A robot-by-match table

Number each robot’s matches 1, 2, 3 and put them side by side. You see improvement, bad days and gaps at once.

```js
export function teamByMatch({ scouting }) {
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const numbered = withinGroup(rows, 'team', 'match', 'nth', (values, i) => `match ${i + 1}`)
  const wide = pivotWider(numbered, { id: 'team', names: 'nth', values: 'tele_speaker_made' })
  const averages = summarise(rows, 'team', { average: (g) => mean(g.map((r) => r.tele_speaker_made)) })
  return top(sortBy(join(wide, averages, 'team'), 'team'), 8, 'average')
}
```

<details><summary>The same in Python</summary>

```python
def team_by_match(scouting):
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    nth = 'match ' + (rows.groupby('team').cumcount() + 1).astype(str)
    wide = rows.assign(nth=nth).pivot(index='team', columns='nth', values='tele_speaker_made')
    wide['average'] = rows.groupby('team').tele_speaker_made.mean()
    return wide.nlargest(8, 'average').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | average | match 1 | match 2 | match 3 | match 4 | match 5 | match 6 | match 7 | match 8 | match 9 | match 10 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 2974 | 8 | 5 | 8 | 9 | 4 | 5 | 6 | 15 | 7 | 14 | 7 |
| 254 | 6.4 | 0 | 6 | 2 | 13 | 8 | 6 | 4 | 6 | 7 | 12 |
| 1323 | 6.2 | 5 | 3 | 4 | 4 | 7 | 2 | 4 | 11 | 9 | 13 |
| 3478 | 6.2 | 5 | 5 | 4 | 4 | 7 | 10 | 4 | 6 | 7 | 10 |
| 5024 | 6.1 | 6 | 6 | 7 | 6 | 4 | 11 | 4 | 7 | 3 | 7 |

The first 5 of 8 rows.

### From alliances to robots

Official files have one row per alliance, with three team columns. Turn each into three rows, and you can group by team.

**Watch out.** The score belongs to all three robots. This average shows good company as much as good robots. OPR separates the two.

```js
export function robotsFromAlliances({ matches }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const teams = summarise(robotRows(quals), 'team', { // one row per robot instead of one per alliance
    matches: (g) => g.length,
    wins: (g) => g.filter((r) => r.result === 'W').length,
    alliance_score: (g) => mean(g.map((r) => r.score)),
  })
  return top(teams, 8, 'alliance_score')
}
```

<details><summary>The same in Python</summary>

```python
def robot_rows(matches):
    """One row per robot instead of one per alliance."""
    return matches.melt(id_vars=[c for c in matches if c not in ('team1', 'team2', 'team3')],
                        value_vars=['team1', 'team2', 'team3'], var_name='station', value_name='team')


def robots_from_alliances(matches):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    rows = robot_rows(quals)
    teams = rows.assign(win=rows.result == 'W').groupby('team').agg(
        matches=('match', 'size'), wins=('win', 'sum'), alliance_score=('score', 'mean'))
    return teams.nlargest(8, 'alliance_score').reset_index()
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| team | matches | wins | alliance_score |
|---:|---:|---:|---:|
| 1690 | 10 | 8 | 202.2 |
| 3339 | 10 | 7 | 188.9 |
| 2230 | 10 | 8 | 188.2 |
| 5990 | 10 | 7 | 187.3 |
| 4590 | 10 | 7 | 187.2 |

The first 5 of 8 rows.

## Combine files

Scouting says who did it. The official result says what happened. Together they are worth much more.

### Add names and ratings

Join on event and team together. A team plays many events, and joining on the team alone copies every row several times.

**Watch out.** Count the rows before and after. If the number grew, the key was not unique.

```js
export function addTeamInfo({ scouting, teams }) {
  const averages = summarise(scouting, ['event', 'team'], { speaker: (g) => mean(g.map((r) => r.tele_speaker_made)) })
  const both = join(averages, teams, ['event', 'team'], 'inner') // both columns must match: a team can play many events
  return pick(top(sortBy(both.filter((r) => r.event === '2024new'), 'team'), 8, 'speaker'), ['team', 'name', 'country', 'speaker', 'opr'])
}
```

<details><summary>The same in Python</summary>

```python
def add_team_info(scouting, teams):
    averages = scouting.groupby(['event', 'team']).tele_speaker_made.mean().rename('speaker').reset_index()
    both = averages.merge(teams, on=['event', 'team'])  # both columns must match: a team can play many events
    return both[both.event == '2024new'].nlargest(8, 'speaker')[['team', 'name', 'country', 'speaker', 'opr']]
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv), 2024 [teams.csv](../seasons/2024/data/teams.csv):

| team | name | country | speaker | opr |
|---:|---|---|---:|---:|
| 2974 | Walton Robotics | USA | 8 | 52.79 |
| 254 | The Cheesy Poofs | USA | 6.4 | 53.89 |
| 1323 | MadTown Robotics | USA | 6.2 | 59.8 |
| 3478 | PrepaTec - LamBot | Mexico | 6.2 | 56.33 |
| 5024 | Raider Robotics | Canada | 6.1 | 31.53 |

The first 5 of 8 rows.

### Compare scouting with the official count

Add up the three scouted robots and put the sum next to the official number of notes. The difference is your scouting error.

**Watch out.** Only compare alliances where all three robots were scouted. A missing scout looks like a big mistake otherwise.

```js
export function scoutedVersusOfficial({ scouting, official }) {
  const made = (r) => r.auto_speaker_made + r.auto_amp_made + r.tele_speaker_made + r.tele_amp_made
  const sums = summarise(scouting, ['event', 'match', 'alliance'], { robots: (g) => g.length, scouted: (g) => sum(g.map(made)) })
  const both = join(official, sums.filter((r) => r.robots === 3), ['event', 'match', 'alliance'], 'inner')
  return both.map((r) => {
    const real = r.auto_speaker_notes + r.auto_amp_notes + r.tele_speaker_notes_plain + r.tele_speaker_notes_amplified + r.tele_amp_notes
    return { event: r.event, match: r.match, alliance: r.alliance, scouted: r.scouted, official: real, error: r.scouted - real }
  })
}
```

<details><summary>The same in Python</summary>

```python
def scouted_versus_official(scouting, official):
    made = scouting[['auto_speaker_made', 'auto_amp_made', 'tele_speaker_made', 'tele_amp_made']].sum(axis=1)
    sums = scouting.assign(made=made).groupby(['event', 'match', 'alliance']).made.agg(robots='size', scouted='sum').reset_index()
    both = official.merge(sums[sums.robots == 3], on=['event', 'match', 'alliance'])
    real = both[['auto_speaker_notes', 'auto_amp_notes', 'tele_speaker_notes_plain', 'tele_speaker_notes_amplified', 'tele_amp_notes']].sum(axis=1)
    return both.assign(official=real, error=both.scouted - real)[['event', 'match', 'alliance', 'scouted', 'official', 'error']]
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv), 2024 [official_breakdowns_wildstang.csv](../seasons/2024/data/official_breakdowns_wildstang.csv):

| event | match | alliance | scouted | official | error |
|---|---|---|---:|---:|---:|
| 2024ilpe | qm1 | red | 18 | 21 | -3 |
| 2024ilpe | qm1 | blue | 8 | 9 | -1 |
| 2024ilpe | qm2 | red | 9 | 9 | 0 |
| 2024ilpe | qm2 | blue | 18 | 18 | 0 |
| 2024ilpe | qm3 | red | 11 | 12 | -1 |

The first 5 of 224 rows.

### Which pairs scored well together

Make every pair inside every alliance, then group by pair. Sort the two team numbers first, or 1690 with 5990 and 5990 with 1690 count as two different pairs.

**Watch out.** This needs a small event. At big events the schedule almost never puts two teams together twice, and even two or three matches are very little proof.

```js
export function partners({ matches }) {
  const rows = matches.filter((r) => r.event === '2025isde1' && r.level === 'qm')
  const pairs = rows.flatMap((r) => {
    const [a, b, c] = [r.team1, r.team2, r.team3].sort((x, y) => x - y)
    return [[a, b], [a, c], [b, c]].map(([team, partner]) => ({ team, partner, score: r.score }))
  })
  const together = summarise(pairs, ['team', 'partner'], { matches: (g) => g.length, average_score: (g) => mean(g.map((r) => r.score)) })
  return top(sortBy(sortBy(together.filter((r) => r.matches > 1), 'partner'), 'team'), 10, 'average_score')
}
```

<details><summary>The same in Python</summary>

```python
def partners(matches):
    rows = matches[(matches.event == '2025isde1') & (matches.level == 'qm')]
    trio = np.sort(rows[['team1', 'team2', 'team3']], axis=1)
    pairs = pd.concat([pd.DataFrame({'team': trio[:, a], 'partner': trio[:, b], 'score': rows.score.values})
                       for a, b in [(0, 1), (0, 2), (1, 2)]])
    together = pairs.groupby(['team', 'partner']).score.agg(matches='size', average_score='mean').reset_index()
    return together[together.matches > 1].nlargest(10, 'average_score')
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| team | partner | matches | average_score |
|---:|---:|---:|---:|
| 1942 | 4416 | 2 | 139 |
| 5614 | 8223 | 2 | 137 |
| 5951 | 6738 | 2 | 105 |
| 5635 | 8175 | 2 | 102.5 |
| 1942 | 8175 | 2 | 93.5 |

The first 5 of 10 rows.

### Follow teams across seasons

Put the files under each other and add a year column. Points mean something else in every game, so use norm_epa, which is on one scale for all years.

```js
export function stackSeasons({ y2022, y2023, y2025, y2026 }) {
  const all = Object.entries({ 2022: y2022, 2023: y2023, 2025: y2025, 2026: y2026 })
    .flatMap(([year, rows]) => rows.map((r) => ({ year: +year, team: r.team, rating: r.norm_epa })))
  const teams = summarise(all, 'team', { years: (g) => g.length, average: (g) => mean(g.map((r) => r.rating)) })
  const best = new Set(top(teams.filter((t) => t.years === 4), 5, 'average').map((t) => t.team))
  return sortBy(sortBy(all.filter((r) => best.has(r.team)), 'year'), 'team')
}
```

<details><summary>The same in Python</summary>

```python
def stack_seasons(y2022, y2023, y2025, y2026):
    seasons = {2022: y2022, 2023: y2023, 2025: y2025, 2026: y2026}
    everyone = pd.concat([d.assign(year=year) for year, d in seasons.items()]).rename(columns={'norm_epa': 'rating'})
    teams = everyone.groupby('team').rating.agg(years='size', average='mean')
    best = teams[teams.years == 4].nlargest(5, 'average').index
    return everyone[everyone.team.isin(best)].sort_values(['team', 'year'])[['year', 'team', 'rating']]
```

</details>

Result, from 2022 [season_teams.csv](../seasons/2022/data/season_teams.csv), 2023 [season_teams.csv](../seasons/2023/data/season_teams.csv), 2025 [season_teams.csv](../seasons/2025/data/season_teams.csv), 2026 [season_teams.csv](../seasons/2026/data/season_teams.csv):

| year | team | rating |
|---:|---:|---:|
| 2022 | 254 | 1940 |
| 2023 | 254 | 1887 |
| 2025 | 254 | 1840 |
| 2026 | 254 | 1950 |
| 2022 | 1323 | 1945 |

The first 5 of 20 rows.

## Summarise each robot

From hundreds of match rows to one line per robot.

### One line per robot

Group the rows by team and calculate what you need for each group. Always keep the number of matches: an average of two matches is not an average of ten.

```js
export function perRobot({ scouting }) {
  const rows = scouting.filter((r) => r.event === '2024new')
  const robots = summarise(rows, 'team', {
    matches: (g) => g.length,
    average: (g) => mean(g.map((r) => r.tele_speaker_made)),
    best: (g) => max(g.map((r) => r.tele_speaker_made)),
  })
  return top(sortBy(robots, 'team'), 8, 'average') // equal averages: lowest team number first
}
```

<details><summary>The same in Python</summary>

```python
def per_robot(scouting):
    rows = scouting[scouting.event == '2024new']
    robots = rows.groupby('team').tele_speaker_made.agg(matches='size', average='mean', best='max')
    return robots.nlargest(8, 'average').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | matches | average | best |
|---:|---:|---:|---:|
| 2974 | 10 | 8 | 15 |
| 254 | 10 | 6.4 | 13 |
| 1323 | 10 | 6.2 | 13 |
| 3478 | 10 | 6.2 | 10 |
| 5024 | 10 | 6.1 | 11 |

The first 5 of 8 rows.

### Floor, ceiling and spread

The floor is what a robot gives you even on a bad day (its 10th percentile), the ceiling what it can do on a good one. Two robots with the same average can be very different picks.

```js
export function floorAndCeiling({ scouting }) {
  const rows = scouting.filter((r) => r.event === '2024new')
  const robots = summarise(rows, 'team', {
    floor: (g) => quantile(g.map((r) => r.tele_speaker_made), 0.1),
    middle: (g) => median(g.map((r) => r.tele_speaker_made)),
    ceiling: (g) => quantile(g.map((r) => r.tele_speaker_made), 0.9),
    spread: (g) => sd(g.map((r) => r.tele_speaker_made)),
  })
  return top(sortBy(robots, 'team'), 8, 'floor')
}
```

<details><summary>The same in Python</summary>

```python
def floor_and_ceiling(scouting):
    notes = scouting[scouting.event == '2024new'].groupby('team').tele_speaker_made
    robots = pd.DataFrame({'floor': notes.quantile(0.1), 'middle': notes.median(), 'ceiling': notes.quantile(0.9), 'spread': notes.std()})
    return robots.nlargest(8, 'floor').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | floor | middle | ceiling | spread |
|---:|---:|---:|---:|---:|
| 2974 | 4.9 | 7 | 14.1 | 3.742 |
| 888 | 4 | 5 | 7.1 | 1.269 |
| 3478 | 4 | 5.5 | 10 | 2.3 |
| 4607 | 3.9 | 5 | 7 | 1.252 |
| 5024 | 3.9 | 6 | 7.4 | 2.234 |

The first 5 of 8 rows.

### A success rate you can trust

2 out of 2 is not better than 9 out of 10. Sort by the low end of the range of rates that fit the data (Wilson’s formula), and few tries no longer win.

```js
export function successRate({ scouting }) {
  const tried = scouting.filter((r) => r.event === '2024new' && ['climbed', 'failed_climb'].includes(r.endgame))
  const robots = summarise(tried, 'team', { tries: (g) => g.length, climbs: (g) => g.filter((r) => r.endgame === 'climbed').length })
  const withRange = derive(robots, {
    rate: (r) => r.climbs / r.tries,
    at_least: (r) => rateInterval(r.climbs, r.tries).low, // 95% sure the real rate is above this
  })
  return top(sortBy(withRange, 'team'), 10, 'at_least')
}
```

<details><summary>The same in Python</summary>

```python
def success_rate(scouting):
    tried = scouting[(scouting.event == '2024new') & scouting.endgame.isin(['climbed', 'failed_climb'])]
    robots = (tried.endgame == 'climbed').groupby(tried.team).agg(tries='size', climbs='sum')
    n, p, z = robots.tries, robots.climbs / robots.tries, 1.96
    robots['rate'] = p
    # 95% sure the real rate is above this (Wilson's formula)
    robots['at_least'] = (p + z**2 / (2 * n) - z * np.sqrt(p * (1 - p) / n + z**2 / (4 * n**2))) / (1 + z**2 / n)
    return robots.nlargest(10, 'at_least').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | tries | climbs | rate | at_least |
|---:|---:|---:|---:|---:|
| 1323 | 10 | 10 | 1 | 0.722 |
| 5985 | 10 | 10 | 1 | 0.722 |
| 9098 | 10 | 10 | 1 | 0.722 |
| 3478 | 9 | 9 | 1 | 0.701 |
| 5472 | 9 | 9 | 1 | 0.701 |

The first 5 of 10 rows.

### Let recent matches count more

Teams fix things. With a half-life of three matches, a match counts half as much as one played three matches later.

**Watch out.** A short half-life follows luck as well as progress. Test it: does it predict the next match better than the plain average?

```js
export function recentCountsMore({ scouting }) {
  const HALF_LIFE = 3 // a match played 3 matches ago counts half
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const robots = [...groupBy(rows, 'team')].map(([team, g]) => {
    const notes = g.map((r) => r.tele_speaker_made)
    const weights = notes.map((_, i) => 0.5 ** ((notes.length - 1 - i) / HALF_LIFE))
    return { team, average: mean(notes), recent: weightedMean(notes, weights), change: weightedMean(notes, weights) - mean(notes) }
  })
  return top(robots, 8, 'change')
}
```

<details><summary>The same in Python</summary>

```python
def recent_counts_more(scouting):
    HALF_LIFE = 3  # a match played 3 matches ago counts half
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    ago = rows.groupby('team').cumcount(ascending=False)
    rows = rows.assign(weight=0.5 ** (ago / HALF_LIFE))
    rows['weighted'] = rows.weight * rows.tele_speaker_made
    robots = rows.groupby('team').agg(average=('tele_speaker_made', 'mean'), weighted=('weighted', 'sum'), weight=('weight', 'sum'))
    robots['recent'] = robots.weighted / robots.weight
    robots['change'] = robots.recent - robots.average
    return robots.nlargest(8, 'change').reset_index()[['team', 'average', 'recent', 'change']]
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | average | recent | change |
|---:|---:|---:|---:|
| 1323 | 6.2 | 8.007 | 1.807 |
| 254 | 6.4 | 7.518 | 1.118 |
| 3015 | 3.6 | 4.688 | 1.088 |
| 3476 | 3.2 | 4.25 | 1.05 |
| 1156 | 5 | 5.969 | 0.969 |

The first 5 of 8 rows.

### Rolling average and trend

The average of the last three matches smooths the jumps. The slope of a straight line through all matches says how much a robot gains per match.

```js
export function rollingAndTrend({ scouting }) {
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const rolling = withinGroup(rows, 'team', 'tele_speaker_made', 'last_three', rollingMean(3))
  const robots = summarise(rolling, 'team', {
    first_three: (g) => g[2].last_three,
    last_three: (g) => g.at(-1).last_three,
    notes_more_per_match: (g) => linearFit(g.map((_, i) => i), g.map((r) => r.tele_speaker_made)).slope,
  })
  return top(robots, 8, 'notes_more_per_match')
}
```

<details><summary>The same in Python</summary>

```python
def rolling_and_trend(scouting):
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    robots = rows.groupby('team').tele_speaker_made.agg(
        first_three=lambda s: s.rolling(3).mean().iloc[2],
        last_three=lambda s: s.rolling(3).mean().iloc[-1],
        notes_more_per_match=lambda s: np.polyfit(range(len(s)), s, 1)[0],
    )
    return robots.nlargest(8, 'notes_more_per_match').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | first_three | last_three | notes_more_per_match |
|---:|---:|---:|---:|
| 1323 | 4 | 11 | 0.873 |
| 254 | 2.667 | 8.333 | 0.642 |
| 3476 | 1 | 5.333 | 0.642 |
| 1156 | 3.667 | 5.667 | 0.63 |
| 2974 | 7.333 | 9.333 | 0.509 |

The first 5 of 8 rows.

### Share of the alliance’s work

Divide each robot’s notes by the notes of its alliance in that match. It shows who carries the team, even in low matches.

```js
export function shareOfAlliance({ scouting }) {
  const rows = derive(scouting.filter((r) => r.event === '2024new'), { notes: (r) => r.tele_speaker_made + r.tele_amp_made })
  const shares = withinGroup(rows, (r) => `${r.match} ${r.alliance}`, 'notes', 'share', (values, i) => (sum(values) ? values[i] / sum(values) : null))
  const robots = summarise(shares, 'team', { notes: (g) => mean(g.map((r) => r.notes)), share: (g) => mean(g.map((r) => r.share)) })
  return top(robots, 8, 'share')
}
```

<details><summary>The same in Python</summary>

```python
def share_of_alliance(scouting):
    rows = scouting[scouting.event == '2024new']
    rows = rows.assign(notes=rows.tele_speaker_made + rows.tele_amp_made)
    total = rows.groupby(['match', 'alliance']).notes.transform('sum')  # same length as rows, so it can be divided
    rows['share'] = (rows.notes / total).where(total > 0)
    return rows.groupby('team')[['notes', 'share']].mean().nlargest(8, 'share').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | notes | share |
|---:|---:|---:|
| 2974 | 14.9 | 0.779 |
| 5024 | 13.1 | 0.756 |
| 254 | 10.8 | 0.613 |
| 6443 | 10.4 | 0.603 |
| 6919 | 10.3 | 0.578 |

The first 5 of 8 rows.

## Compare fairly

Notes, climbs and passes have different sizes. Put them on one scale before you mix them.

### Percentiles

The share of the event that a robot beats, from 0 to 1. Everybody understands “better than 90% of the robots here”.

**Watch out.** Percentiles hide distance: the best robot is at 1 whether it leads by a little or by a lot.

```js
export function percentiles({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  const scaled = Object.fromEntries(columns.map((c) => [c, percentRanks(robots.map((r) => r[c]))])) // 0 = lowest at the event, 1 = highest
  return robots.map((r, i) => ({ team: r.team, ...Object.fromEntries(columns.map((c) => [c, scaled[c][i]])) }))
}
```

It uses `skills()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


def percentiles(scouting):
    robots = skills(scouting)
    return ((robots.rank() - 1) / (len(robots) - 1)).reset_index()  # 0 = lowest at the event, 1 = highest
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | speaker | amp | passes | climbs |
|---:|---:|---:|---:|---:|
| 58 | 0.703 | 0.25 | 0.365 | 0.797 |
| 59 | 0.757 | 0.791 | 0.547 | 0.797 |
| 85 | 0.412 | 0.392 | 0.824 | 0.426 |
| 111 | 0.703 | 0.811 | 0.811 | 0.054 |
| 254 | 0.986 | 0.878 | 0.642 | 0.797 |

The first 5 of 75 rows.

### Standard scores

How many typical steps above or below the average. Unlike percentiles, a runaway leader stays a runaway leader. Use these for similarity and grouping.

```js
export function standardScores({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  const scaled = Object.fromEntries(columns.map((c) => [c, zScores(robots.map((r) => r[c]))])) // 0 = average, +1 = one typical step above
  return robots.map((r, i) => ({ team: r.team, ...Object.fromEntries(columns.map((c) => [c, scaled[c][i]])) }))
}
```

It uses `skills()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


def standard_scores(scouting):
    robots = skills(scouting)
    return ((robots - robots.mean()) / robots.std()).reset_index()  # 0 = average, +1 = one typical step above
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | speaker | amp | passes | climbs |
|---:|---:|---:|---:|---:|
| 58 | 0.385 | -0.824 | -0.534 | 0.924 |
| 59 | 0.778 | 0.876 | 0.072 | 0.924 |
| 85 | -0.345 | -0.428 | 0.92 | -0.1 |
| 111 | 0.385 | 0.932 | 0.88 | -1.806 |
| 254 | 1.789 | 1.272 | 0.354 | 0.924 |

The first 5 of 75 rows.

### A weighted pick list

Decide what your alliance needs, give each skill a weight, and add up. Change the weights and watch who stays near the top: those are the safe choices.

**Watch out.** The weights are your opinion. Write them on the list, so that people argue about the weights and not about the robots.

```js
export function pickList({ scouting }) {
  const WEIGHTS = { speaker: 0.45, passes: 0.2, climbs: 0.25, amp: 0.1 } // what your alliance needs; they add up to 1
  const robots = percentiles({ scouting })
  const scored = derive(robots, { score: (r) => sum(Object.entries(WEIGHTS).map(([skill, weight]) => weight * r[skill])) })
  return pick(rank(scored, 'score', { name: 'place' }).slice(0, 10), ['place', 'team', 'score', 'speaker', 'amp', 'passes', 'climbs'])
}
```

It uses `percentiles()` and `skills()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


def percentiles(scouting):
    robots = skills(scouting)
    return ((robots.rank() - 1) / (len(robots) - 1)).reset_index()  # 0 = lowest at the event, 1 = highest


SKILLS = ['speaker', 'amp', 'passes', 'climbs']


def pick_list(scouting):
    WEIGHTS = {'speaker': 0.45, 'passes': 0.2, 'climbs': 0.25, 'amp': 0.1}  # what your alliance needs; they add up to 1
    robots = percentiles(scouting)
    robots['score'] = sum(weight * robots[skill] for skill, weight in WEIGHTS.items())
    robots['place'] = robots.score.rank(method='min', ascending=False).astype(int)
    return robots.nsmallest(10, 'place')[['place', 'team', 'score', *SKILLS]]
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| place | team | score | speaker | amp | passes | climbs |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1323 | 0.926 | 0.966 | 0.757 | 0.845 | 0.986 |
| 2 | 254 | 0.859 | 0.986 | 0.878 | 0.642 | 0.797 |
| 3 | 3478 | 0.85 | 0.966 | 0.73 | 0.547 | 0.932 |
| 4 | 3339 | 0.803 | 0.878 | 0.838 | 0.622 | 0.797 |
| 5 | 359 | 0.774 | 0.912 | 0.966 | 0.338 | 0.797 |

The first 5 of 10 rows.

### Rebuild the official ranking

Points for the win plus the bonus points, averaged over the matches played. Once you can rebuild today’s ranking, you can ask what happens if the next match is lost.

**Watch out.** A win was worth 2 points until 2024 and is worth 3 since 2025.

```js
export function rankingTable({ matches }) {
  const WIN = 3, TIE = 1 // since 2025; a win was worth 2 before
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const earned = derive(robotRows(quals), { rp: (r) => (r.result === 'W' ? WIN : r.result === 'T' ? TIE : 0) + r.rp1 + r.rp2 + r.rp3 })
  const teams = summarise(earned, 'team', { matches: (g) => g.length, points: (g) => sum(g.map((r) => r.rp)), average: (g) => mean(g.map((r) => r.rp)) })
  return pick(rank(sortBy(teams, 'team'), 'average'), ['rank', 'team', 'matches', 'points', 'average']) // equal teams share a rank
}
```

<details><summary>The same in Python</summary>

```python
def robot_rows(matches):
    """One row per robot instead of one per alliance."""
    return matches.melt(id_vars=[c for c in matches if c not in ('team1', 'team2', 'team3')],
                        value_vars=['team1', 'team2', 'team3'], var_name='station', value_name='team')


def ranking_table(matches):
    WIN, TIE = 3, 1  # since 2025; a win was worth 2 before
    rows = robot_rows(matches[(matches.event == '2025iscmp') & (matches.level == 'qm')])
    rows['earned'] = rows.result.map({'W': WIN, 'T': TIE, 'L': 0}) + rows.rp1 + rows.rp2 + rows.rp3
    teams = rows.groupby('team').earned.agg(matches='size', points='sum', average='mean').reset_index()
    teams['rank'] = teams.average.rank(method='min', ascending=False).astype(int)  # equal teams share a rank
    return teams.sort_values(['rank', 'team'])[['rank', 'team', 'matches', 'points', 'average']]
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| rank | team | matches | points | average |
|---:|---:|---:|---:|---:|
| 1 | 1690 | 10 | 51 | 5.1 |
| 2 | 2230 | 10 | 49 | 4.9 |
| 3 | 5951 | 10 | 47 | 4.7 |
| 4 | 2231 | 10 | 46 | 4.6 |
| 4 | 5635 | 10 | 46 | 4.6 |

The first 5 of 45 rows.

### When you have only three matches

Early averages are too extreme: the best start is usually part luck. Pull each one a little toward the event average. The table shows how far each guess was from the rest of the event.

```js
export function fewMatches({ scouting }) {
  const rows = sortBy(scouting.filter((r) => r.event === '2024new'), 'match_number')
  const robots = [...groupBy(rows, 'team').values()].map((g) => {
    const notes = g.map((r) => r.tele_speaker_made)
    return { early: mean(notes.slice(0, 3)), later: mean(notes.slice(3)) }
  })
  const everyone = mean(robots.map((r) => r.early))
  const guesses = {
    'its first 3 matches': (r) => r.early,
    'the event average': () => everyone,
    'pulled toward the average': (r) => shrink(r.early, 3, everyone, 2), // the average counts as 2 extra matches
  }
  return Object.entries(guesses).map(([guess, f]) => ({ guess, typical_miss: mean(robots.map((r) => Math.abs(f(r) - r.later))) }))
}
```

<details><summary>The same in Python</summary>

```python
def few_matches(scouting):
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    notes = rows.groupby('team').tele_speaker_made
    early, later = notes.apply(lambda s: s.iloc[:3].mean()), notes.apply(lambda s: s.iloc[3:].mean())
    guesses = {
        'its first 3 matches': early,
        'the event average': early.mean(),
        'pulled toward the average': (3 * early + 2 * early.mean()) / (3 + 2),  # the average counts as 2 extra matches
    }
    return pd.DataFrame([{'guess': name, 'typical_miss': (guess - later).abs().mean()} for name, guess in guesses.items()])
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| guess | typical_miss |
|---|---:|
| its first 3 matches | 1.339 |
| the event average | 1.512 |
| pulled toward the average | 1.121 |

### Compare robots from different events

Five notes at a small event is not five notes at the championship. Measure each robot against its own event, in typical steps above the average.

**Watch out.** At a stronger event, the same robot gets a lower number. That is the field, not the robot.

```js
export function acrossEvents({ scouting }) {
  const averages = summarise(scouting, ['event', 'team'], { speaker: (g) => mean(g.map((r) => r.tele_speaker_made)) })
  const scaled = withinGroup(averages, 'event', 'speaker', 'above_event', (values, i) => (values[i] - mean(values)) / sd(values))
  const twice = [...groupBy(scaled, 'team').values()].filter((g) => g.length > 1).flat()
  return sortBy(sortBy(twice, 'event'), 'team')
}
```

<details><summary>The same in Python</summary>

```python
def across_events(scouting):
    averages = scouting.groupby(['event', 'team']).tele_speaker_made.mean().rename('speaker').reset_index()
    event = averages.groupby('event').speaker
    averages['above_event'] = (averages.speaker - event.transform('mean')) / event.transform('std')
    return averages[averages.duplicated('team', keep=False)].sort_values('team', kind='stable')
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| event | team | speaker | above_event |
|---|---:|---:|---:|
| 2024ilch | 111 | 4.545 | 1.164 |
| 2024ilpe | 111 | 3.4 | 0.39 |
| 2024new | 111 | 3.9 | 0.385 |
| 2024ilch | 112 | 3.6 | 0.639 |
| 2024ilpe | 112 | 1.5 | -0.568 |

The first 5 of 33 rows.

## Prepare numbers for drawing

Histograms, smooth curves, box plots and field maps all need a small calculation first.

### Bins for a histogram

Round each score down to a multiple of 25 and count. Try two or three widths: too narrow is noise, too wide hides the shape.

```js
export function bins({ matches }) {
  const WIDTH = 25
  const scores = matches.flatMap((r) => [r.red, r.blue])
  const rows = summarise(scores.map((s) => ({ from: Math.floor(s / WIDTH) * WIDTH })), 'from', { alliances: (g) => g.length })
  return sortBy(derive(rows, { to: (r) => r.from + WIDTH, share: (r) => r.alliances / scores.length }), 'from')
}
```

<details><summary>The same in Python</summary>

```python
def bins(matches):
    WIDTH = 25
    scores = pd.concat([matches.red, matches.blue])
    rows = (scores // WIDTH * WIDTH).value_counts().sort_index().rename_axis('from').rename('alliances').reset_index()
    return rows.assign(to=rows['from'] + WIDTH, share=rows.alliances / len(scores))
```

</details>

Result, from 2025 [season_matches.csv](../seasons/2025/data/season_matches.csv):

| from | alliances | to | share |
|---:|---:|---:|---:|
| 0 | 935 | 25 | 0.026 |
| 25 | 3807 | 50 | 0.107 |
| 50 | 6182 | 75 | 0.173 |
| 75 | 7186 | 100 | 0.201 |
| 100 | 6425 | 125 | 0.18 |

The first 5 of 14 rows.

### A smooth curve instead of bars

Put a small hill on every score and add the hills up. This is the shape inside violin plots and ridgelines.

**Watch out.** The curve can reach below zero, where no score exists. Cut it there.

```js
export function density({ matches }) {
  const scores = matches.filter((r) => r.event === '2025iscmp').map((r) => r.score)
  const curve = kde(scores) // curve(x) is the height of the smooth line at x
  return Array.from({ length: 14 }, (_, i) => ({ score: i * 25, height: curve(i * 25) }))
}
```

<details><summary>The same in Python</summary>

```python
def density(matches):
    scores = matches[matches.event == '2025iscmp'].score.to_numpy()
    q1, q3 = np.quantile(scores, [0.25, 0.75])
    width = 0.9 * min(scores.std(ddof=1), (q3 - q1) / 1.34) * len(scores) ** -0.2
    at = np.arange(14) * 25
    hills = np.exp(-0.5 * ((at[:, None] - scores) / width) ** 2)  # one small hill per score, added up
    return pd.DataFrame({'score': at, 'height': hills.sum(axis=1) / (len(scores) * width * np.sqrt(2 * np.pi))})
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| score | height |
|---:|---:|
| 0 | 0 |
| 25 | 0 |
| 50 | 0 |
| 75 | 0.001 |
| 100 | 0.003 |

The first 5 of 14 rows.

### The five numbers of a box plot

The box is the middle half, the line is the median, and the whiskers reach the last value within 1.5 box lengths.

```js
export function boxNumbers({ matches }) {
  return [...groupBy(matches, 'week')].map(([week, g]) => {
    const b = boxStats(g.flatMap((r) => [r.red, r.blue]))
    return { week, low: b.low, q1: b.q1, median: b.median, q3: b.q3, high: b.high, outliers: b.outliers.length }
  })
}
```

It uses `outliers()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def box_numbers(matches):
    def box(s):
        q1, middle, q3 = s.quantile([0.25, 0.5, 0.75])
        inside = s[s.between(q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1))]
        return pd.Series({'low': inside.min(), 'q1': q1, 'median': middle, 'q3': q3, 'high': inside.max(), 'outliers': len(s) - len(inside)})
    scores = matches.melt(id_vars='week', value_vars=['red', 'blue'], value_name='score')
    return scores.groupby('week').score.apply(box).unstack().reset_index()
```

</details>

Result, from 2025 [season_matches.csv](../seasons/2025/data/season_matches.csv):

| week | low | q1 | median | q3 | high | outliers |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 3 | 55 | 81 | 108 | 187 | 19 |
| 2 | 0 | 49 | 75 | 101 | 179 | 61 |
| 3 | 0 | 57 | 83 | 112 | 194 | 52 |
| 4 | 0 | 69 | 96 | 125 | 209 | 40 |
| 5 | 0 | 75 | 102 | 132 | 217 | 67 |

The first 5 of 7 rows.

### Put both alliances on one side of the field

Mirror the red positions onto the blue side, and every spot has twice the data. Then round to squares of one metre and count.

**Watch out.** Some fields are mirrored and others are turned around. For a turned field, change y as well: width minus y.

```js
export function oneSideOfTheField({ scouting }) {
  const FIELD = 16.54 // metres, from season.json
  const rows = uniqueBy(scouting.filter((r) => r.start_x_m !== null), (r) => `${r.match} ${r.team}`, 'last')
    .map((r) => ({ x: r.alliance === 'red' ? FIELD - r.start_x_m : r.start_x_m, y: r.start_y_m, auto: r.auto_pieces })) // mirror red onto blue
  const spots = derive(rows, { x: (r) => Math.floor(r.x), y: (r) => Math.floor(r.y) }) // squares of one metre
  const counts = summarise(spots, ['x', 'y'], { robots: (g) => g.length, auto_pieces: (g) => mean(g.map((r) => r.auto)) })
  return top(sortBy(sortBy(counts, 'y'), 'x'), 8, 'robots')
}
```

<details><summary>The same in Python</summary>

```python
def one_side_of_the_field(scouting):
    FIELD = 16.54  # metres, from season.json
    rows = scouting.dropna(subset='start_x_m').drop_duplicates(['match', 'team'], keep='last')
    x = rows.start_x_m.where(rows.alliance == 'blue', FIELD - rows.start_x_m)  # mirror red onto blue
    spots = rows.assign(x=x // 1, y=rows.start_y_m // 1)  # squares of one metre
    counts = spots.groupby(['x', 'y']).auto_pieces.agg(robots='size', auto_pieces='mean').reset_index()
    return counts.sort_values('robots', ascending=False, kind='stable').head(8)
```

</details>

Result, from 2023 [scouting_3176.csv](../seasons/2023/data/scouting_3176.csv):

| x | y | robots | auto_pieces |
|---:|---:|---:|---:|
| 2 | 0 | 84 | 0.464 |
| 2 | 4 | 76 | 0.434 |
| 2 | 3 | 69 | 0.551 |
| 2 | 2 | 40 | 0.5 |
| 3 | 0 | 9 | 0.333 |

The first 5 of 8 rows.

## Rate robots

What the final scores alone can tell you about each robot.

### OPR from the scores

Every match says: these three robots together made this score. Many matches give many such equations, and OPR is the answer that fits them all best.

**Watch out.** There must be clearly more alliance scores than robots. In the first hours of an event, OPR is mostly noise.

```js
export function oprRating({ matches }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const alliances = quals.map((r) => ({ teams: [r.team1, r.team2, r.team3], score: r.score }))
  const ratings = opr(alliances) // which rating per robot explains all the scores best?
  return top([...ratings].map(([team, points]) => ({ team, opr: points })), 8, 'opr')
}
```

<details><summary>The same in Python</summary>

```python
def opr(quals, column):
    """Each robot's share of an alliance number, by least squares."""
    line = quals[['team1', 'team2', 'team3']].to_numpy()
    teams = np.unique(line)
    played = (line[:, :, None] == teams).any(axis=1).astype(float)  # rows = alliances, columns = teams, 1 = was on the field
    return pd.Series(np.linalg.lstsq(played, quals[column].to_numpy(float), rcond=None)[0], index=pd.Index(teams, name='team'))


def opr_rating(matches):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    return opr(quals, 'score').rename('opr').nlargest(8).reset_index()
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| team | opr |
|---:|---:|
| 1690 | 102.046 |
| 5990 | 92.913 |
| 2230 | 86.154 |
| 4590 | 84.09 |
| 1942 | 79.961 |

The first 5 of 8 rows.

### OPR for any column

The same calculation works for coral, algae or climbs. With the opponents’ score it gives DPR, a hint about defense.

```js
export function splitAnyColumn({ matches }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const alliances = quals.map((r) => ({ teams: [r.team1, r.team2, r.team3], l4: r.coral_l4, net: r.net_algae, against: r.opp_score }))
  const l4 = opr(alliances, 'l4'), net = opr(alliances, 'net'), dpr = opr(alliances, 'against')
  return top([...l4].map(([team, value]) => ({ team, level_4_coral: value, net_algae: net.get(team), opponents_score: dpr.get(team) })), 8, 'level_4_coral')
}
```

<details><summary>The same in Python</summary>

```python
def opr(quals, column):
    """Each robot's share of an alliance number, by least squares."""
    line = quals[['team1', 'team2', 'team3']].to_numpy()
    teams = np.unique(line)
    played = (line[:, :, None] == teams).any(axis=1).astype(float)  # rows = alliances, columns = teams, 1 = was on the field
    return pd.Series(np.linalg.lstsq(played, quals[column].to_numpy(float), rcond=None)[0], index=pd.Index(teams, name='team'))


def split_any_column(matches):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    rows = pd.DataFrame({'level_4_coral': opr(quals, 'coral_l4'), 'net_algae': opr(quals, 'net_algae'), 'opponents_score': opr(quals, 'opp_score')})
    return rows.nlargest(8, 'level_4_coral').reset_index()
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| team | level_4_coral | net_algae | opponents_score |
|---:|---:|---:|---:|
| 5990 | 5.539 | 2.545 | 43.989 |
| 1690 | 5.315 | 1.717 | 42.446 |
| 5715 | 5.104 | 0.528 | 55.462 |
| 4744 | 5.009 | 0.029 | 43.26 |
| 2230 | 4.769 | 1.916 | 48.26 |

The first 5 of 8 rows.

### Elo from wins and losses

Everyone starts at 1500. After each match the winners take points from the losers, and more when the win was a surprise. It needs no scores at all.

```js
export function eloRating({ matches }) {
  const rows = sortBy(matches.filter((r) => r.event === '2025iscmp' && r.alliance === 'red'), 'time')
  const blue = new Map(matches.filter((r) => r.event === '2025iscmp' && r.alliance === 'blue').map((r) => [r.match, r]))
  const rating = new Map(), of = (team) => rating.get(team) ?? 1500
  for (const red of rows) {
    const A = [red.team1, red.team2, red.team3], b = blue.get(red.match), B = [b.team1, b.team2, b.team3]
    const change = eloChange(mean(A.map(of)), mean(B.map(of)), { W: 1, T: 0.5, L: 0 }[red.result])
    A.forEach((t) => rating.set(t, of(t) + change))
    B.forEach((t) => rating.set(t, of(t) - change))
  }
  return top([...rating].map(([team, elo]) => ({ team, elo })), 8, 'elo')
}
```

<details><summary>The same in Python</summary>

```python
def elo_rating(matches):
    event = matches[matches.event == '2025iscmp']
    blue = event[event.alliance == 'blue'].set_index('match')
    rating = {}
    for red in event[event.alliance == 'red'].sort_values('time', kind='stable').itertuples():
        a, b = [red.team1, red.team2, red.team3], list(blue.loc[red.match, ['team1', 'team2', 'team3']])
        strength = [np.mean([rating.get(t, 1500) for t in side]) for side in (a, b)]
        expected = 1 / (1 + 10 ** ((strength[1] - strength[0]) / 400))
        change = 32 * ({'W': 1, 'T': 0.5, 'L': 0}[red.result] - expected)
        for t in a:
            rating[t] = rating.get(t, 1500) + change
        for t in b:
            rating[t] = rating.get(t, 1500) - change
    return pd.Series(rating, name='elo').rename_axis('team').nlargest(8).reset_index()
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| team | elo |
|---:|---:|
| 1690 | 1655.985 |
| 5990 | 1637.185 |
| 2230 | 1609.082 |
| 5951 | 1604.385 |
| 3339 | 1579.961 |

The first 5 of 8 rows.

### Who had a lucky schedule

Average the strength of each robot’s partners and opponents. If the partners were stronger, the ranking flatters the robot.

```js
export function scheduleLuck({ matches, teams }) {
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const epa = new Map(teams.filter((r) => r.event === '2025iscmp').map((r) => [r.team, r.epa]))
  const lineup = new Map(quals.map((r) => [`${r.match} ${r.alliance}`, [r.team1, r.team2, r.team3]]))
  const average = (list) => mean(list.map((t) => epa.get(t)))
  const rows = robotRows(quals).map((r) => ({
    team: r.team,
    partners: average(lineup.get(`${r.match} ${r.alliance}`).filter((t) => t !== r.team)),
    opponents: average(lineup.get(`${r.match} ${r.alliance === 'red' ? 'blue' : 'red'}`)),
  }))
  const teamsLuck = summarise(rows, 'team', { partners: (g) => mean(g.map((r) => r.partners)), opponents: (g) => mean(g.map((r) => r.opponents)) })
  return top(derive(teamsLuck, { luck: (r) => r.partners - r.opponents }), 8, 'luck') // above zero: friends stronger than rivals
}
```

It uses `partners()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def robot_rows(matches):
    """One row per robot instead of one per alliance."""
    return matches.melt(id_vars=[c for c in matches if c not in ('team1', 'team2', 'team3')],
                        value_vars=['team1', 'team2', 'team3'], var_name='station', value_name='team')


def schedule_luck(matches, teams):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    epa = teams[teams.event == '2025iscmp'].set_index('team').epa
    rows = robot_rows(quals)
    rows['epa'] = rows.team.map(epa)
    total = rows.groupby(['match', 'alliance']).epa.sum()
    other = rows.alliance.map({'red': 'blue', 'blue': 'red'})
    rows['partners'] = (total.loc[list(zip(rows.match, rows.alliance))].to_numpy() - rows.epa) / 2
    rows['opponents'] = total.loc[list(zip(rows.match, other))].to_numpy() / 3
    each = rows.groupby('team')[['partners', 'opponents']].mean()
    return each.assign(luck=each.partners - each.opponents).nlargest(8, 'luck').reset_index()  # above zero: friends stronger than rivals
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv), 2025 [teams.csv](../seasons/2025/data/teams.csv):

| team | partners | opponents | luck |
|---:|---:|---:|---:|
| 3211 | 56.237 | 48.435 | 7.802 |
| 5135 | 52.205 | 46.033 | 6.172 |
| 5614 | 52.77 | 46.672 | 6.098 |
| 1937 | 53.064 | 47.096 | 5.969 |
| 5635 | 51.773 | 46.083 | 5.69 |

The first 5 of 8 rows.

## Predict

A prediction is only useful if you know how often it is wrong.

### The chance to win a match

Add up the ratings of each alliance, and look at how far real scores usually are from such sums. The gap compared with that miss gives the chance.

```js
export function winChances({ matches, teams }) {
  const event = matches.filter((r) => r.event === '2025iscmp'), epa = new Map(teams.filter((r) => r.event === '2025iscmp').map((r) => [r.team, r.epa]))
  const expected = (r) => sum([r.team1, r.team2, r.team3].map((t) => epa.get(t)))
  const miss = sd(event.filter((r) => r.level === 'qm').map((r) => r.score - expected(r))) // how far scores usually are from the sum
  const blue = new Map(event.filter((r) => r.alliance === 'blue').map((r) => [r.match, r]))
  return event.filter((r) => r.alliance === 'red' && r.level !== 'qm').map((r) => {
    const b = blue.get(r.match)
    return { match: r.match, red: expected(r), blue: expected(b), red_chance: winChance(expected(r), miss, expected(b), miss), winner: r.score > b.score ? 'red' : r.score < b.score ? 'blue' : 'tie' }
  })
}
```

<details><summary>The same in Python</summary>

```python
def normal_cdf(z):
    from math import erf, sqrt
    return 0.5 * (1 + erf(z / sqrt(2)))


def win_chances(matches, teams):
    event = matches[matches.event == '2025iscmp']
    epa = teams[teams.event == '2025iscmp'].set_index('team').epa
    event = event.assign(expected=sum(event[c].map(epa) for c in ['team1', 'team2', 'team3']))
    quals, playoffs = event[event.level == 'qm'], event[event.level != 'qm']
    miss = (quals.score - quals.expected).std()  # how far scores usually are from the sum
    both = playoffs[playoffs.alliance == 'red'].merge(playoffs[playoffs.alliance == 'blue'], on='match', suffixes=('_red', '_blue'))
    chance = ((both.expected_red - both.expected_blue) / (miss * np.sqrt(2))).map(normal_cdf)
    winner = both.result_red.map({'W': 'red', 'L': 'blue', 'T': 'tie'})
    return pd.DataFrame({'match': both.match, 'red': both.expected_red, 'blue': both.expected_blue, 'red_chance': chance, 'winner': winner})
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv), 2025 [teams.csv](../seasons/2025/data/teams.csv):

| match | red | blue | red_chance | winner |
|---|---:|---:|---:|---|
| sf1m1 | 215.3 | 170.15 | 0.935 | red |
| sf2m1 | 182.25 | 171.82 | 0.637 | red |
| sf3m1 | 191.97 | 179.51 | 0.662 | red |
| sf4m1 | 187.78 | 162.22 | 0.805 | red |
| sf5m1 | 170.15 | 152.37 | 0.725 | red |

The first 5 of 16 rows.

### Play the rest of the event 2,000 times

Toss a loaded coin for every match that is left, rank everybody by wins, and repeat. Count how often each team ends in the top eight.

**Watch out.** These are simulated results. Say so on the chart. This short version also ranks by wins only, without the bonus points.

```js
export function simulateRanking({ matches }) {
  const TIMES = 2000, KNOWN = 50, SEATS = 8 // pretend only the first 50 qualification matches were played
  const quals = matches.filter((r) => r.event === '2025iscmp' && r.level === 'qm')
  const teamsOf = (r) => [r.team1, r.team2, r.team3], wins = new Map(quals.flatMap(teamsOf).map((t) => [t, 0]))
  for (const r of quals) if (r.num <= KNOWN && r.result === 'W') teamsOf(r).forEach((t) => wins.set(t, wins.get(t) + 1))
  const left = quals.filter((r) => r.num > KNOWN && r.alliance === 'red')
  const other = new Map(quals.filter((r) => r.alliance === 'blue').map((r) => [r.num, r]))
  const inTop = new Map([...wins.keys()].map((t) => [t, 0])), rng = random(1)
  for (let i = 0; i < TIMES; i++) {
    const total = new Map(wins)
    for (const r of left) teamsOf(rng() < r.win_prob ? r : other.get(r.num)).forEach((t) => total.set(t, total.get(t) + 1))
    const order = [...total].map(([team, w]) => ({ team, w: w + rng() * 0.5 })).sort((a, b) => b.w - a.w) // equal wins: a coin decides
    order.slice(0, SEATS).forEach((d) => inTop.set(d.team, inTop.get(d.team) + 1))
  }
  const rows = [...inTop].map(([team, n]) => ({ team, wins_so_far: wins.get(team), chance_of_top_8: n / TIMES }))
  return top(sortBy(rows, 'team'), 12, 'chance_of_top_8')
}
```

<details><summary>The same in Python</summary>

```python
def robot_rows(matches):
    """One row per robot instead of one per alliance."""
    return matches.melt(id_vars=[c for c in matches if c not in ('team1', 'team2', 'team3')],
                        value_vars=['team1', 'team2', 'team3'], var_name='station', value_name='team')


def simulate_ranking(matches):
    TIMES, KNOWN, SEATS = 2000, 50, 8  # pretend only the first 50 qualification matches were played
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    team_columns = ['team1', 'team2', 'team3']
    teams = np.unique(quals[team_columns])
    place = {t: i for i, t in enumerate(teams)}
    known = robot_rows(quals[(quals.num <= KNOWN) & (quals.result == 'W')])
    wins = known.team.value_counts().reindex(teams, fill_value=0).to_numpy()
    left = quals[quals.num > KNOWN]
    red, blue = left[left.alliance == 'red'].set_index('num'), left[left.alliance == 'blue'].set_index('num')
    red_ix, blue_ix = (side[team_columns].replace(place).to_numpy() for side in (red, blue.loc[red.index]))
    rng, in_top = np.random.default_rng(1), np.zeros(len(teams))
    for _ in range(TIMES):
        red_wins = rng.random(len(red)) < red.win_prob.to_numpy()
        winners = np.where(red_wins[:, None], red_ix, blue_ix)
        total = wins + np.bincount(winners.ravel(), minlength=len(teams)) + rng.random(len(teams)) * 0.5  # equal wins: a coin decides
        in_top[np.argsort(-total)[:SEATS]] += 1
    rows = pd.DataFrame({'team': teams, 'wins_so_far': wins, 'chance_of_top_8': in_top / TIMES})
    return rows.nlargest(12, 'chance_of_top_8')
```

</details>

Result, from 2025 [matches.csv](../seasons/2025/data/matches.csv):

| team | wins_so_far | chance_of_top_8 |
|---:|---:|---:|
| 1690 | 5 | 0.965 |
| 5990 | 5 | 0.844 |
| 2230 | 5 | 0.825 |
| 5614 | 5 | 0.805 |
| 4744 | 6 | 0.707 |

The first 5 of 12 rows.

### Is a 70% chance really 70%?

Take all matches where the forecast was about 70% and count how many were won. In an honest forecast, both numbers agree in every group.

```js
export function honestForecast({ matches }) {
  const played = matches.filter((r) => r.red !== r.blue).map((r) => ({ said: r.red_win_prob, won: r.red > r.blue ? 1 : 0 }))
  const rows = derive(played, { group: (r) => Math.min(9, Math.floor(r.said * 10)) })
  return sortBy(summarise(rows, 'group', {
    matches: (g) => g.length,
    said: (g) => mean(g.map((r) => r.said)),
    happened: (g) => mean(g.map((r) => r.won)), // an honest forecast has said = happened
  }), 'group')
}
```

<details><summary>The same in Python</summary>

```python
def honest_forecast(matches):
    played = matches[matches.red != matches.blue]
    rows = pd.DataFrame({'said': played.red_win_prob, 'won': played.red > played.blue})
    rows['group'] = (rows.said * 10).astype(int).clip(upper=9)
    return rows.groupby('group').agg(matches=('won', 'size'), said=('said', 'mean'), happened=('won', 'mean')).reset_index()  # honest: said = happened
```

</details>

Result, from 2023 [season_matches.csv](../seasons/2023/data/season_matches.csv):

| group | matches | said | happened |
|---:|---:|---:|---:|
| 0 | 1373 | 0.056 | 0.04 |
| 1 | 1537 | 0.151 | 0.124 |
| 2 | 1559 | 0.249 | 0.219 |
| 3 | 1533 | 0.348 | 0.349 |
| 4 | 1546 | 0.45 | 0.445 |

The first 5 of 10 rows.

## Find patterns

What goes together, what it is worth, and who plays alike.

### Which skills go together

+1 means they rise together, 0 means no straight-line link, and -1 means one falls as the other rises. Here, robots that score in the speaker also score in the amp, while passing has almost nothing to do with either.

**Watch out.** It does not say what causes what.

```js
export function correlations({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  return columns.map((a) => ({ skill: a, ...Object.fromEntries(columns.map((b) => [b, correlation(robots.map((r) => r[a]), robots.map((r) => r[b]))])) }))
}
```

It uses `skills()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


def correlations(scouting):
    return skills(scouting).corr().rename_axis('skill').reset_index()
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| skill | speaker | amp | passes | climbs |
|---|---:|---:|---:|---:|
| speaker | 1 | 0.689 | 0.035 | 0.277 |
| amp | 0.689 | 1 | -0.141 | 0.227 |
| passes | 0.035 | -0.141 | 1 | 0.29 |
| climbs | 0.277 | 0.227 | 0.29 | 1 |

### What is one action worth?

Fit the official points to the scouted counts. In the manual an amp note is worth 1 point. Here it comes out near 3, because amp notes also make the next speaker notes worth more.

```js
export function whatIsItWorth({ scouting, official }) {
  const count = (f) => (g) => sum(g.map(f))
  const sums = summarise(scouting, ['event', 'match', 'alliance'], {
    robots: (g) => g.length,
    speaker: count((r) => r.tele_speaker_made), amp: count((r) => r.tele_amp_made), climb: count((r) => (r.endgame === 'climbed' ? 1 : 0)),
  })
  const rows = join(official, sums.filter((r) => r.robots === 3), ['event', 'match', 'alliance'], 'inner')
  const fit = multiFit(rows.map((r) => [r.speaker, r.amp, r.climb]), rows.map((r) => r.teleop_points)) // official points from scouted counts
  return ['nothing at all', 'one speaker note', 'one amp note', 'one climb'].map((what, i) => ({ what, points: fit.coef[i] }))
}
```

<details><summary>The same in Python</summary>

```python
def what_is_it_worth(scouting, official):
    rows = scouting.assign(climb=scouting.endgame == 'climbed')
    sums = rows.groupby(['event', 'match', 'alliance']).agg(
        robots=('team', 'size'), speaker=('tele_speaker_made', 'sum'), amp=('tele_amp_made', 'sum'), climb=('climb', 'sum')).reset_index()
    both = official.merge(sums[sums.robots == 3], on=['event', 'match', 'alliance'])
    inputs = np.column_stack([np.ones(len(both)), both[['speaker', 'amp', 'climb']].astype(float)])
    points = np.linalg.lstsq(inputs, both.teleop_points, rcond=None)[0]  # official points from scouted counts
    return pd.DataFrame({'what': ['nothing at all', 'one speaker note', 'one amp note', 'one climb'], 'points': points})
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv), 2024 [official_breakdowns_wildstang.csv](../seasons/2024/data/official_breakdowns_wildstang.csv):

| what | points |
|---|---:|
| nothing at all | -2.829 |
| one speaker note | 2.473 |
| one amp note | 3.19 |
| one climb | 4.551 |

### Sort robots into types

K-means makes three groups of robots that look alike. Look at the averages of each group and give it a name yourself, such as shooter or feeder.

**Watch out.** You always get as many groups as you ask for, even when there are none.

```js
export function robotTypes({ scouting }) {
  const robots = skills(scouting), columns = ['speaker', 'amp', 'passes', 'climbs']
  const scaled = columns.map((c) => zScores(robots.map((r) => r[c]))) // same scale first, or the biggest number decides alone
  const { labels } = kmeans(robots.map((_, i) => scaled.map((v) => v[i])), 3)
  const groups = summarise(derive(robots, { type: (r, i) => labels[i] }), 'type', {
    robots: (g) => g.length, ...Object.fromEntries(columns.map((c) => [c, (g) => mean(g.map((r) => r[c]))])),
  })
  return sortBy(groups, 'speaker', 'desc').map(({ type, ...rest }) => rest)
}
```

It uses `skills()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def kmeans(x, k, tries=30, seed=1):
    """Groups the rows of x into k kinds: put each row with its nearest centre, move the centres, repeat."""
    rng, best = np.random.default_rng(seed), None
    for _ in range(tries):
        centers = x[rng.choice(len(x), k, replace=False)]
        for _ in range(50):
            label = np.linalg.norm(x[:, None] - centers, axis=2).argmin(axis=1)
            centers = np.array([x[label == i].mean(axis=0) if (label == i).any() else centers[i] for i in range(k)])
        cost = ((x - centers[label]) ** 2).sum()
        if best is None or cost < best[0]:
            best = cost, label
    return best[1]


def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


SKILLS = ['speaker', 'amp', 'passes', 'climbs']


def robot_types(scouting):
    robots = skills(scouting)
    scaled = (robots - robots.mean()) / robots.std()  # same scale first, or the biggest number decides alone
    kind = kmeans(scaled.to_numpy(), 3)
    groups = robots.groupby(kind).agg(robots=('speaker', 'size'), **{s: (s, 'mean') for s in SKILLS})
    return groups.sort_values('speaker', ascending=False)
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| robots | speaker | amp | passes | climbs |
|---:|---:|---:|---:|---:|
| 18 | 5.55 | 4.517 | 2.333 | 0.694 |
| 26 | 2.85 | 1.388 | 5.227 | 0.696 |
| 31 | 2.165 | 1.426 | 1.574 | 0.294 |

### Find the robots most like this one

When your first choice is taken, who plays the same way? Measure the distance between robots over all skills, after putting them on one scale.

```js
export function similarRobots({ scouting }) {
  const TEAM = 254
  const robots = standardScores({ scouting }), vector = (r) => [r.speaker, r.amp, r.passes, r.climbs]
  const target = vector(robots.find((r) => r.team === TEAM))
  const rows = robots.filter((r) => r.team !== TEAM).map((r) => ({ team: r.team, difference: distance(vector(r), target) }))
  return sortBy(rows, 'difference').slice(0, 6) // the closest robots play most alike
}
```

It uses `standardScores()` and `skills()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


def standard_scores(scouting):
    robots = skills(scouting)
    return ((robots - robots.mean()) / robots.std()).reset_index()  # 0 = average, +1 = one typical step above


def similar_robots(scouting):
    TEAM = 254
    robots = standard_scores(scouting).set_index('team')
    difference = np.sqrt(((robots - robots.loc[TEAM]) ** 2).sum(axis=1)).rename('difference')
    return difference.drop(TEAM).nsmallest(6).reset_index()  # the closest robots play most alike
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

| team | difference |
|---:|---:|
| 3339 | 0.505 |
| 5804 | 0.625 |
| 3478 | 0.867 |
| 1323 | 1.111 |
| 59 | 1.122 |

The first 5 of 6 rows.

## Check the scouts

Know how good your own data is before you build a pick list on it.

### How far off is each scout?

Give each scout the error of the alliances they worked on. The other two scouts share it, so it only says something after many matches.

**Watch out.** Use it to help people and to improve the form. Never publish it with names.

```js
export function scoutError({ scouting, official }) {
  const errors = new Map(scoutedVersusOfficial({ scouting, official }).map((r) => [`${r.event} ${r.match} ${r.alliance}`, r.error]))
  const rows = scouting.map((r) => ({ scout: r.scouter, error: errors.get(`${r.event} ${r.match} ${r.alliance}`) })).filter((r) => r.error !== undefined)
  const scouts = summarise(rows, 'scout', {
    forms: (g) => g.length,
    average_error: (g) => mean(g.map((r) => r.error)), // shared with two other scouts, so it only means something over many matches
    typical_size: (g) => mean(g.map((r) => Math.abs(r.error))),
  })
  return sortBy(sortBy(scouts.filter((r) => r.forms >= 15), 'scout'), 'typical_size')
}
```

It uses `scoutedVersusOfficial()` from [recipes.js](recipes.js).

<details><summary>The same in Python</summary>

```python
def scouted_versus_official(scouting, official):
    made = scouting[['auto_speaker_made', 'auto_amp_made', 'tele_speaker_made', 'tele_amp_made']].sum(axis=1)
    sums = scouting.assign(made=made).groupby(['event', 'match', 'alliance']).made.agg(robots='size', scouted='sum').reset_index()
    both = official.merge(sums[sums.robots == 3], on=['event', 'match', 'alliance'])
    real = both[['auto_speaker_notes', 'auto_amp_notes', 'tele_speaker_notes_plain', 'tele_speaker_notes_amplified', 'tele_amp_notes']].sum(axis=1)
    return both.assign(official=real, error=both.scouted - real)[['event', 'match', 'alliance', 'scouted', 'official', 'error']]


def scout_error(scouting, official):
    errors = scouted_versus_official(scouting, official)[['event', 'match', 'alliance', 'error']]
    rows = scouting.merge(errors, on=['event', 'match', 'alliance'])
    scouts = rows.groupby('scouter').error.agg(
        forms='size',
        average_error='mean',  # shared with two other scouts, so it only means something over many matches
        typical_size=lambda s: s.abs().mean(),
    ).rename_axis('scout').reset_index()
    return scouts[scouts.forms >= 15].sort_values(['typical_size', 'scout'])
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv), 2024 [official_breakdowns_wildstang.csv](../seasons/2024/data/official_breakdowns_wildstang.csv):

| scout | forms | average_error | typical_size |
|---|---:|---:|---:|
| S07 | 20 | -0.05 | 1.05 |
| S38 | 37 | -0.757 | 1.081 |
| S06 | 28 | -0.036 | 1.179 |
| S36 | 36 | -0.361 | 1.194 |
| S16 | 31 | -0.742 | 1.323 |

The first 5 of 19 rows.

### Do two scouts see the same thing?

Let two people watch the same robot now and then. Kappa takes away the agreement that pure guessing would give: 0 is luck and 1 is perfect.

```js
export function twoScouts({ scouting }) {
  const pairs = [...groupBy(scouting.filter((r) => r.on_schedule === 1), (r) => `${r.event} ${r.match} ${r.team}`).values()].filter((g) => g.length === 2)
  const same = mean(pairs.map(([a, b]) => (a.climbed === b.climbed ? 1 : 0)))
  const yes = mean(pairs.flat().map((r) => r.climbed)), luck = yes ** 2 + (1 - yes) ** 2 // how often two guessers would agree
  return [
    { check: 'robots watched twice', result: pairs.length },
    { check: 'same answer about the climb', result: same },
    { check: 'the same after removing luck (kappa)', result: (same - luck) / (1 - luck) },
    { check: 'speaker notes apart, on average', result: mean(pairs.map(([a, b]) => Math.abs(a.tele_speaker - b.tele_speaker))) },
  ]
}
```

<details><summary>The same in Python</summary>

```python
def two_scouts(scouting):
    rows = scouting[scouting.on_schedule == 1]
    pairs = [g for _, g in rows.groupby(['event', 'match', 'team']) if len(g) == 2]
    same = np.mean([g.climbed.nunique() == 1 for g in pairs])
    yes = pd.concat(pairs).climbed.mean()
    luck = yes**2 + (1 - yes) ** 2  # how often two guessers would agree
    return pd.DataFrame([
        {'check': 'robots watched twice', 'result': len(pairs)},
        {'check': 'same answer about the climb', 'result': same},
        {'check': 'the same after removing luck (kappa)', 'result': (same - luck) / (1 - luck)},
        {'check': 'speaker notes apart, on average', 'result': np.mean([g.tele_speaker.max() - g.tele_speaker.min() for g in pairs])},
    ])
```

</details>

Result, from 2024 [scouting_4099.csv](../seasons/2024/data/scouting_4099.csv):

| check | result |
|---|---:|
| robots watched twice | 37 |
| same answer about the climb | 0.838 |
| the same after removing luck (kappa) | 0.67 |
| speaker notes apart, on average | 1.243 |

## Bring data in, send it out

Get next season into the same shape, and every chart here works again.

### Load a new season from The Blue Alliance

A download from their API has one object per match. This turns it into the matches.csv shape used in this vault, so the charts run on your new event. The example holds three real matches in the same layout.

**Watch out.** You need your own free key from your account page there. Keep it out of your code and out of GitHub.

```js
export function fromTheBlueAlliance({ download }) {
  const number = (key) => +key.replace('frc', '')
  return download.flatMap((m) => ['red', 'blue'].map((alliance) => {
    const mine = m.alliances[alliance], other = m.alliances[alliance === 'red' ? 'blue' : 'red'], parts = m.score_breakdown?.[alliance] ?? {}
    const [team1, team2, team3] = mine.team_keys.map(number)
    return {
      event: m.event_key, match: m.key.split('_')[1], level: m.comp_level, set: m.set_number, num: m.match_number, time: m.actual_time ?? m.time, alliance,
      team1, team2, team3, score: mine.score, opp_score: other.score, result: mine.score > other.score ? 'W' : mine.score < other.score ? 'L' : 'T',
      auto: parts.autoPoints ?? null, foul: parts.foulPoints ?? null,
    }
  })).sort((a, b) => matchOrder(a.match) - matchOrder(b.match))
}
```

<details><summary>The same in Python</summary>

```python
def match_order(match):
    """Sorts match names the way an event runs: qm1, qm2, ... sf1m1, ... f1m1"""
    import re
    level, a, b = re.match(r'([a-z]+)(\d+)(?:m(\d+))?', match).groups()
    return {'qm': 0, 'ef': 1, 'qf': 2, 'sf': 3, 'f': 4}[level] * 10**6 + (int(a) * 1000 + int(b) if b else int(a))


def from_the_blue_alliance(download):
    rows = []
    for m in download:
        for alliance, rival in [('red', 'blue'), ('blue', 'red')]:
            mine, other = m['alliances'][alliance], m['alliances'][rival]
            parts = (m.get('score_breakdown') or {}).get(alliance, {})
            team1, team2, team3 = (int(k.removeprefix('frc')) for k in mine['team_keys'])
            rows.append({
                'event': m['event_key'], 'match': m['key'].split('_')[1], 'level': m['comp_level'], 'set': m['set_number'], 'num': m['match_number'],
                'time': m.get('actual_time') or m['time'], 'alliance': alliance, 'team1': team1, 'team2': team2, 'team3': team3,
                'score': mine['score'], 'opp_score': other['score'],
                'result': 'W' if mine['score'] > other['score'] else 'L' if mine['score'] < other['score'] else 'T',
                'auto': parts.get('autoPoints'), 'foul': parts.get('foulPoints'),
            })
    return pd.DataFrame(rows).sort_values('match', key=lambda s: s.map(match_order), kind='stable')
```

</details>

Result, from [tba-example.json](../guide/tba-example.json):

| event | match | level | set | num | time | alliance | team1 | team2 | team3 | score | opp_score | result | auto | foul |
|---|---|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---|---:|---:|
| 2025iscmp | qm2 | qm | 1 | 2 | 1742976480 | red | 3083 | 5928 | 2630 | 160 | 164 | L | 44 | 12 |
| 2025iscmp | qm2 | qm | 1 | 2 | 1742976480 | blue | 4744 | 1937 | 3339 | 164 | 160 | W | 37 | 8 |
| 2025iscmp | qm10 | qm | 1 | 10 | 1742980320 | red | 4416 | 5654 | 9740 | 110 | 142 | L | 25 | 0 |
| 2025iscmp | qm10 | qm | 1 | 10 | 1742980320 | blue | 4744 | 7067 | 5635 | 142 | 110 | W | 32 | 0 |
| 2025iscmp | f1m1 | f | 1 | 1 | 1743084540 | red | 5654 | 1690 | 5990 | 190 | 218 | L | 72 | 0 |

The first 5 of 6 rows.

### Save your table

CSV opens in Excel, Google Sheets, Tableau and Python. Names with a comma inside get quotes automatically.

```js
export function saveAsCsv({ scouting }) {
  const rows = pick(scouting.slice(0, 4), ['event', 'match', 'team', 'tele_speaker_made', 'auto_note_preload', 'auto_note_wa'])
  return toCsv(rows) // text: put it in a file, or in new Blob([text]) to offer a download
}
```

<details><summary>The same in Python</summary>

```python
def save_as_csv(scouting):
    rows = scouting.head(4)[['event', 'match', 'team', 'tele_speaker_made', 'auto_note_preload', 'auto_note_wa']]
    rows = rows.convert_dtypes()  # a blank turns a whole-number column into 1.0, 0.0; this turns it back
    return rows.to_csv(index=False, lineterminator='\n')  # or rows.to_csv('my_file.csv', index=False)
```

</details>

Result, from 2024 [scouting_wildstang.csv](../seasons/2024/data/scouting_wildstang.csv):

```
event,match,team,tele_speaker_made,auto_note_preload,auto_note_wa
2024ilpe,qm1,5041,5,0,0
2024ilpe,qm1,4096,6,1,0
2024ilpe,qm1,4143,3,0,0
2024ilpe,qm1,8880,1,1,0
```
