<img src="site/brand/banner.svg" alt="General Angels" width="100%">

# chartsVault

**400 ways to show FRC data, from ten real seasons, ready to copy for the next game.**

<table>
<tr><td><a href="seasons/2017/charts/30-rotor-chain.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2017-30-dark.webp"><img src="thumbs/2017-30.webp" width="200" alt="How far down the rotor chain did they get? (Gear-train diagram)"></picture></a></td><td><a href="seasons/2024/charts/32-planned-routes.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2024-32-dark.webp"><img src="thumbs/2024-32.webp" width="200" alt="Which way do autos plan to drive? (Route network on the field)"></picture></a></td><td><a href="seasons/2023/charts/26-grid-heat.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2023-26-dark.webp"><img src="thumbs/2023-26.webp" width="200" alt="Which nodes fill up most often? (Grid heat map)"></picture></a></td><td><a href="seasons/2022/charts/30-hangar-rungs.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2022-30-dark.webp"><img src="thumbs/2022-30.webp" width="200" alt="Which rung do robots reach? (Hangar rung diagram)"></picture></a></td></tr>
<tr><td><a href="seasons/2018/charts/10-district-stream.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2018-10-dark.webp"><img src="thumbs/2018-10.webp" width="200" alt="Where were matches played each week? (Streamgraph)"></picture></a></td><td><a href="seasons/2016/charts/07-tier-list.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2016-07-dark.webp"><img src="thumbs/2016-07.webp" width="200" alt="Which robots belong in the same tier? (Tier list)"></picture></a></td><td><a href="seasons/2024/charts/40-alliance-card.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2024-40-dark.webp"><img src="thumbs/2024-40.webp" width="200" alt="Who are we playing with? (Alliance card)"></picture></a></td><td><a href="seasons/2023/charts/15-auto-teleop-contours.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2023-15-dark.webp"><img src="thumbs/2023-15.webp" width="200" alt="Where is the crowd, and who is outside it? (Density contours)"></picture></a></td></tr>
<tr><td><a href="seasons/2022/charts/37-rank-odds-stack.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2022-37-dark.webp"><img src="thumbs/2022-37.webp" width="200" alt="Who can still finish in the top 8? (Stacked rank odds)"></picture></a></td><td><a href="seasons/2018/charts/30-region-chord.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2018-30-dark.webp"><img src="thumbs/2018-30.webp" width="200" alt="Which regions teamed up on Einstein? (Chord diagram)"></picture></a></td><td><a href="seasons/2025/charts/31-reef-wheel.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2025-31-dark.webp"><img src="thumbs/2025-31.webp" width="200" alt="Which branches of the reef get used? (Reef branch wheel)"></picture></a></td><td><a href="seasons/2026/charts/31-auto-density.js"><picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/2026-31-dark.webp"><img src="thumbs/2026-31.webp" width="200" alt="Where is the field busiest in auto? (Field density contours)"></picture></a></td></tr>
</table>

Every chart here is drawn from real matches and real scouting, answers one question, and lives in one small file. When the new game comes out, find a chart you like, change the few lines that read the data, and you have your own.

| I want to | Go to |
|---|---|
| study teams, robot designs and the quality of my scouting | `strategy.html` in the gallery, and [how its numbers are made](docs/STRATEGY.md) |
| look through all the charts | the gallery: run it as shown below, or browse [every chart by question](docs/ALL-CHARTS.md) |
| clean, join and calculate scouting data | [Work with data](guide/README.md): 49 recipes in JavaScript and Python |
| change a chart or make a new one | [Make a chart](docs/MAKE-A-CHART.md) |
| use the charts in a React app | [Use the charts in React](docs/REACT.md) |
| know what a column means | [The official files](docs/OFFICIAL-DATA.md), and `DATA.md` in every season folder |
| know where the data comes from | [Data sources and licences](docs/DATA-SOURCES.md) |

## Open the gallery

You need [Node.js](https://nodejs.org). There is nothing to install and nothing to build, and it works without internet, so you can use it in the pits.

```
git clone https://github.com/LahavPelts/chartsVault.git
cd chartsVault
npm start
```

Then open http://localhost:8027. Search by word, by question or by season. Every chart page shows how to read the chart, the data behind it, and the code with a copy button.

To put the gallery online for free, open the repository settings on GitHub, choose **Pages**, and publish the `main` branch from the root folder.

## Which chart do I need?

| When you need | Try |
|---|---|
| Before the next match, for the drive team | [Match preview sheet](seasons/2017/charts/40-match-preview.js), [Drive-team cheat sheet](seasons/2023/charts/39-drive-team-sheet.js), [Alliance card](seasons/2024/charts/40-alliance-card.js), [Tale of the tape](seasons/2026/charts/39-tale-of-the-tape.js), [Head-to-head grid](seasons/2017/charts/03-who-beat-whom.js) |
| Building a pick list | [Tier list](seasons/2016/charts/07-tier-list.js), [Weighted pick list](seasons/2023/charts/04-weighted-pick-list.js), [Filter cascade](seasons/2024/charts/05-shortlist.js), [Lower-bound ranking](seasons/2020/charts/06-safe-ranking.js), [Pick-list board](seasons/2026/charts/05-pick-list-board.js), [Gap-filling bars](seasons/2025/charts/06-gap-filling.js), [Alliance builder](seasons/2026/charts/04-alliance-builder.js) |
| Is this robot reliable? | [Floor-median-ceiling dots](seasons/2019/charts/03-floor-to-ceiling.js), [Box plot with points](seasons/2020/charts/08-box-with-points.js), [Control chart](seasons/2017/charts/26-control-chart.js), [Survival curve](seasons/2019/charts/25-time-to-failure.js), [Raincloud](seasons/2022/charts/08-climb-rain.js) |
| Who is getting better? | [Rolling average](seasons/2017/charts/25-rolling-form.js), [Recency-weighted average](seasons/2024/charts/21-recent-matches-count.js), [Sparkline table](seasons/2019/charts/23-form-lines.js), [Trend arrow table](seasons/2025/charts/24-trend-arrows.js), [Bump chart](seasons/2018/charts/18-rank-race.js) |
| Where do robots score on the field? | [Zone volume and accuracy map](seasons/2024/charts/30-range-or-close.js), [Grid heat map](seasons/2023/charts/26-grid-heat.js), [Polar shot chart](seasons/2022/charts/31-polar-shots.js), [Reef branch wheel](seasons/2025/charts/31-reef-wheel.js), [Rocket diagram](seasons/2019/charts/30-rocket-fill.js) |
| What do robots do in auto? | [Route network on the field](seasons/2024/charts/32-planned-routes.js), [Travel map](seasons/2026/charts/32-auto-road-map.js), [Start position map](seasons/2023/charts/29-auto-starts.js), [Conflict table](seasons/2024/charts/39-auto-conflicts.js), [Field density contours](seasons/2026/charts/31-auto-density.js) |
| Will we rank in the top 8? | [Rank-odds heat map](seasons/2018/charts/36-rank-odds.js), [Stacked rank odds](seasons/2022/charts/37-rank-odds-stack.js), [Clinch chart](seasons/2024/charts/26-when-is-it-safe.js), [What-if curve](seasons/2019/charts/35-rocket-what-if.js), [Distance to the cut line](seasons/2018/charts/20-cut-line.js) |
| Which robots play alike? | [Similarity ranking](seasons/2022/charts/18-most-like-us.js), [Similarity map (MDS)](seasons/2025/charts/15-similarity-map.js), [Dendrogram](seasons/2019/charts/19-robot-families.js), [Cluster scatter](seasons/2023/charts/14-robot-types.js), [RadViz](seasons/2026/charts/12-radviz.js) |
| What wins matches? | [Odds-ratio forest plot](seasons/2016/charts/24-win-odds.js), [Logistic curve](seasons/2018/charts/28-winning-auto.js), [Payoff matrix](seasons/2024/charts/38-strategy-payoff.js), [Coefficient plot](seasons/2023/charts/16-what-counts-most.js), [Side-by-side waterfalls](seasons/2024/charts/27-winners-and-losers.js) |
| Can we trust our scouting? | [Scouted versus official scatter](seasons/2017/charts/38-scouted-vs-official.js), [Bland-Altman plot](seasons/2024/charts/19-scout-agreement.js), [Agreement matrix](seasons/2022/charts/39-climb-agreement.js), [Missing-value matrix](seasons/2019/charts/38-missing-answers.js), [Digit preference chart](seasons/2026/charts/38-last-digits.js), [Taylor diagram](seasons/2026/charts/15-taylor-diagram.js) |
| Explaining the season to parents and sponsors | [Waffle chart](seasons/2016/charts/10-hundred-points.js), [Annotated line](seasons/2016/charts/25-season-story.js), [Event recap poster](seasons/2026/charts/40-event-poster.js), [World bubble map](seasons/2022/charts/32-world-of-frc.js), [Year-over-year lines](seasons/2026/charts/19-ten-seasons.js) |

For all of them, sorted by question: [docs/ALL-CHARTS.md](docs/ALL-CHARTS.md).

## The ten seasons

| Season | Game | Charts | Scouting files |
|---|---|---:|---:|
| [2016](seasons/2016/README.md) | **Stronghold**: Robots drove over castle defenses, threw boulders into the opposing tower and finished by climbing it. | 40 | 5 |
| [2017](seasons/2017/README.md) | **Steamworks**: Robots carried gears to an airship to start its rotors, shot plastic balls into a boiler to build steam pressure, and climbed ropes before time ran out. | 40 | 2 |
| [2018](seasons/2018/README.md) | **Power Up**: Robots stacked yellow cubes to tip a shared scale and two switches, earned points for every second they kept them tipped, and climbed the scale tower at the end. | 40 | 3 |
| [2019](seasons/2019/README.md) | **Deep Space**: Robots closed hatches with round panels, filled two rockets and a cargo ship with orange balls, then climbed back onto a three-level platform. | 40 | 6 |
| [2020](seasons/2020/README.md) | **Infinite Recharge**: Robots shot foam balls called power cells into a tall three-hole port, could spin a colour wheel, and finished by hanging from a swinging bar that paid extra when it was level. | 40 | 3 |
| [2022](seasons/2022/README.md) | **Rapid React**: Robots shot oversized tennis balls of their own colour into a two-level hub in the middle of the field, then climbed a set of four rungs. | 40 | 4 |
| [2023](seasons/2023/README.md) | **Charged Up**: Robots placed cones and cubes on a three-row grid, linked neighbouring nodes, and balanced together on a tilting charge station. | 40 | 9 |
| [2024](seasons/2024/README.md) | **Crescendo**: Robots fed foam rings called notes into a high speaker and a low amp, then hung from chains on their stage. | 40 | 8 |
| [2025](seasons/2025/README.md) | **Reefscape**: Robots hung PVC pipes (coral) on the branches of a hexagonal reef, cleared rubber balls (algae) out of the way, and climbed hanging cages at the end. | 40 | 8 |
| [2026](seasons/2026/README.md) | **Rebuilt**: Robots gathered hundreds of foam balls and shot them into a hub that switched on and off during the match, and a few climbed a three-rung tower. | 40 | 9 |

2021 is missing because no normal matches were played that year.

## Take one for next season

```js
import { show } from './lib/chart.js'
show(document.querySelector('#here'), 'seasons/2025/charts/01-event-beeswarm.js')
```

A chart file has three functions, and only the first one knows about the game:

1. `prepare(files)` turns CSV rows into the few columns the chart needs. **This is the part you rewrite.**
2. `draw(element, rows)` draws them. It works the same in every season.
3. `takeaway(rows)` writes the sentence under the title from the numbers, so it stays true with your data.

A whole new season takes five steps. They are at the end of [Make a chart](docs/MAKE-A-CHART.md#next-season).

## What is in here

```
index.html, chart.html, season.html, data.html    the gallery
lib/                  the drawing, data and statistics tools that all charts share
seasons/<year>/       charts, data, rules and field of one season
guide/                the data recipes
docs/                 how to make a chart, what the files mean, credits
react/                a small React component
tools/                local server, chart checker, thumbnails
vendor/               D3 and one font, so that everything works offline
```

## Thank you

This would not exist without the teams that share their scouting: 111 WildStang, 4915 Spartronics, 4099 The Falcons, 5654 Phoenix, 6135 Arctos, 3176 Purple Precision, 7451 AvengerRobotics, 6328 Mechanical Advantage, 1678 Citrus Circuits, 1676 Pascack PI-oneers, 180 S.P.A.M., 195 CyberKnights, 3128 Aluminum Narwhals, 4061 SciBorgs, 997 Spartan Robotics, 4089, 4488, 3663, 4611 and 4201, and without [Statbotics](https://www.statbotics.io) and [The Blue Alliance](https://www.thebluealliance.com). Please keep their credits when you copy their data. If your team would rather not have its data here, open an issue and it will be removed.

Not affiliated with FIRST.
