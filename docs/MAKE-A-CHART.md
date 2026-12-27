# Make a chart

Every chart in this vault is one small file with the same four parts. Copy the one closest to what you want, change `prepare()`, and you have your own.

```
seasons/2025/charts/01-event-beeswarm.js     the chart
seasons/2025/data/teams.csv                  its data
seasons/2025/season.json                     the season's rules and field
```

## The four parts

```js
import { d3, frame, xAxis, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2025-01',                         // year and file number
  title: 'Who stands out from the pack?',
  question: 'How strong is each robot compared with everyone else at the event?',
  form: 'Beeswarm',                      // the name of the technique, used once in the whole vault
  family: 'distribution',                // see lib/families.js
  data: 'teams.csv',                     // or a list: ['teams.csv', 'matches.csv']
  scope: 'Israel district championship 2025, all 45 robots',   // where the numbers come from
  shape: '[{ team, name, value }] one row per robot',
  read: 'Each dot is a robot. Dots pile up where many robots are alike.',
  adapt: 'Works for any one number per robot. Change value in prepare().',
}

// 1. files -> rows. The only part that knows column names, so it is the only part to rewrite next season.
export function prepare({ teams }, season) { return rows }

// 2. rows -> picture. Knows nothing about FRC data files.
export function draw(el, rows, { season }) { }

// 3. rows -> one or two sentences that say what the picture shows, with real numbers.
export function takeaway(rows, season) { return '...' }
```

`files` holds one array of rows per CSV, named after the file without `.csv`. Numbers are already numbers and empty cells are `null`.

Put it on any page:

```js
import { show } from './lib/chart.js'
show(document.querySelector('#here'), 'seasons/2025/charts/01-event-beeswarm.js')
```

Or give `draw()` your own rows, with no CSV and no season at all. Keep them in the order that `prepare()` returns:

```js
import { draw } from './seasons/2025/charts/01-event-beeswarm.js'
draw(document.querySelector('#here'), [{ team: 1690, name: 'Orbit', value: 102 }, { team: 5990, name: 'TRIGON', value: 84 }], {})
```

## The toolbox

`lib/vault.js`, for drawing:

| Helper | What it does |
|---|---|
| `frame(el, { height, margin })` | Clears the element and returns `{ g, w, h, svg, defs, margin }`. Draw in `g`; (0,0) is the top left of the plot. |
| `panel(el)` | The same for charts made of HTML instead of SVG (tables, tiles, cards). |
| `xAxis(f, scale, { label, format, grid, ticks, values })`, `yAxis(...)` | Quiet axes with the label in the right place. |
| `refLine(f, { x or y, scale, label })` | Dashed line for a target, limit or average. |
| `legend(f, [{ label, color, shape }])`, `rampLegend(f, scale, { label })` | Legends above the chart. Shapes: rect, dot, ring, line, dash. |
| `tip(marks, d => ({ title, rows: [[label, value, color]] }))` | Tooltip on bars, dots and cells. Works by mouse, touch and keyboard. |
| `nearest(f, points, { x, y, r }, content)` | Tooltip for crowded scatter plots: the closest dot answers. |
| `crosshair(f, { xs, x, dots }, content)` | Tooltip for lines and areas. |
| `bar(x, y, w, h, end)` | Bar path, rounded at the data end only (`right`, `left`, `up`, `down`). |
| `labelPoints(f, points, { x, y, text, r, max })` | Names dots without overlaps, most important first. |
| `cased(lines)` | Gives a line an edge in the background colour, for lines that cross filled marks. |
| `endLabels(f, lines, { y, text, color })`, `spread(items, { pos, gap })` | Names at the end of lines, pushed apart. |
| `swarm(items, { pos, r })` | Beeswarm positions: adds `.offset`. |
| `roomFor(labels)`, `textWidth(text)` | Margins that fit the longest name. |
| `choose`, `slider`, `button`, `memory` | Controls for charts you can play with. |
| `C`, `cat(names)`, `seq(domain)`, `diverge([low, middle, high])`, `inkOn(fill)`, `alliance('red')` | Colours. See below. |
| `fmt.one`, `fmt.int`, `fmt.pct`, `fmt.signed`, `fmt.nth` | Numbers as text. |

`lib/data.js` reshapes tables (`groupBy`, `summarise`, `join`, `pivotLonger`, `robotRows`, `withinGroup`, ...). `lib/stats.js` does the maths (`median`, `linearFit`, `kde`, `opr`, `bootstrap`, `pca`, ...). `lib/field.js` draws the field in metres. The [data guide](../guide/README.md) shows them working on real scouting files. For React, see [REACT.md](REACT.md).

## House rules

They are why 400 charts look like one family. The checker enforces most of them.

**Say one thing.** A chart answers the question in its title. If it answers two, make two charts.

**Colour has a job.**
- Bright red (`C.red`) and bright blue (`C.blue`) are alliances. Never use them for anything else.
- Everything else is General Angels navy and pink: `C.s1` is navy, `C.s2` is pink. If a chart shows alliances as well, take `C.s3` to `C.s5` instead, so nobody mixes them up.
- Your own team colours? Change the values in `lib/vault.css`; all 400 charts follow.
- Different things get `cat([...])`, always in the same order. Three colours at most on a scatter plot or map, six anywhere.
- More and less get `seq()`: one hue, light to dark.
- Above and below a middle get `diverge()`.
- Good, warning and bad get `C.good`, `C.warn`, `C.bad`, and always a word or an icon as well.
- When one robot matters, give it colour and make the rest `C.muted`.
- Never write a colour value in a chart. Dark mode only works because every colour has a name.

**Text is ink.** Words and numbers are never painted in a data colour; put a coloured mark beside them.

**Keep the marks light.** Bars up to 24px thick, lines 2px, dots at least 8px across, 2px of background between things that touch. Grid lines are thin and solid. Dashed lines are only for targets, limits and averages.

**Label the few that matter.** The leader, the outlier, your own team. The tooltip has the rest.

**One scale per direction.** Never put two different y axes on one chart. Bars start at zero.

**Show the doubt.** Few matches means a wide range. If anything is simulated, the chart says "simulated".

**Be kind.** Name the best robots, never the worst. Bad driving, breakdowns and low ratings are shown for the whole event or without team numbers.

**The takeaway is calculated.** Write it from `rows`, so it stays true when the data changes. Say what the reader should notice, with a number, in words a new student understands.

**It works at 360 pixels.** Scouts read on phones. Use `f.w` to drop labels or shrink dots when there is no room.

## Check it

```
npm install          once, for the checker only
npm run check -- 2025-01
```

This draws the chart in a real browser at desktop and phone width and reports labels that overlap or fall off the edge, bad numbers, missing tooltips and colours outside the palette. It saves a picture to `.shots/`. Look at the picture too: the checker cannot tell whether the chart makes sense.

## Next season

1. Copy `seasons/2026` to `seasons/2027` and delete the charts you do not want.
2. Rewrite `season.json`: scoring, ranking points and the field shapes in metres. The field drawing, the match clock and the rules tables all read from it.
3. Export your scouting to `seasons/2027/data/`, one row per robot per match.
4. In each chart, change the column names in `prepare()`. Leave `draw()` alone until it works.
5. Run `npm run check -- 2027`, then `npm run catalog` to add the new charts to the gallery.
