import { d3, rampLegend, seq, tip, fmt } from '../../../lib/vault.js'
import { field, toBlue } from '../../../lib/field.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2026-31',
  title: 'Where is the field busiest in auto?',
  question: 'Which places do most robots drive through in the first 20 seconds?',
  form: 'Field density contours',
  family: 'field',
  data: 'auto_paths_3128.csv',
  scope: 'Curie division 2026, 673 auto runs (one robot in one match) drawn by scouts in 124 qualification matches',
  shape: '[{ share, area, paths, peak, exits }] one row per contour level, lowest first; area is GeoJSON in grid steps, peak is the share at the busiest spot, exits counts the way out of the zone',
  read: 'Read it like a map of hills: each line joins places with the same traffic, and the stronger the pink, the more robots drove within 30 cm of that place. Red robots are turned around so that everybody starts on the left. The trench is the low tunnel along each wall; the bump is the ramp beside the hub. The big percentages are something else: of all runs that left the zone, how many went out through that opening first. Scouts drew the paths by hand, so expect errors of 20 to 30 cm, and the paths have no times.',
  adapt: 'Works for any drawn paths or positions in metres. Set LEVELS to the shares you want lines for, and GATES to the openings robots choose between.',
}

const LEVELS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35], CELL = 0.15, NEAR = 0.3, SEEN = 9.3   // metres
const GATE_X = 4.63                                                                // the line through the middle of the hub
const GATES = [{ name: 'Trench', y: [0, 1.4], at: 0.64 }, { name: 'Bump', y: [1.4, 3.44], at: 2.51 }, { name: 'Bump', y: [4.63, 6.6], at: 5.56 }, { name: 'Trench', y: [6.6, 8.07], at: 7.43 }]

export function prepare({ auto_paths_3128 }, season) {
  const { lengthM, widthM } = season.field, nx = Math.ceil(lengthM / CELL), ny = Math.ceil(widthM / CELL), count = new Array(nx * ny).fill(0), reach = Math.ceil(NEAR / CELL)
  const drawn = uniqueBy([...groupBy(auto_paths_3128, (r) => `${r.match} ${r.team} ${r.scouter}`).values()], (g) => `${g[0].match} ${g[0].team}`)   // a few robots were drawn by two scouts
  const paths = drawn.map((g) => g.map((r) => toBlue(season, { x: r.x_m, y: r.y_m, alliance: r.alliance }, { turn: true })))
  for (const path of paths) {
    const seen = new Set()   // a robot counts once per cell, however long it stays or turns there
    for (const p of evenly(path, CELL / 2)) {
      const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL)
      for (let i = cx - reach; i <= cx + reach; i++) for (let j = cy - reach; j <= cy + reach; j++) {
        if (i >= 0 && j >= 0 && i < nx && j < ny && Math.hypot((i + 0.5) * CELL - p.x, (j + 0.5) * CELL - p.y) <= NEAR) seen.add(j * nx + i)
      }
    }
    for (const cell of seen) count[cell]++
  }
  const exits = d3.rollup(paths.map(wayOut).filter((g) => g >= 0), (g) => g.length, (g) => g)
  return d3.contours().size([nx, ny]).thresholds(LEVELS.map((s) => s * paths.length))(count)
    .map((area, i) => ({ share: LEVELS[i], area, paths: paths.length, peak: d3.max(count) / paths.length, exits: GATES.map((g, j) => ({ ...g, count: exits.get(j) ?? 0 })) }))
}
/** Points at equal distance along a drawn line. */
const evenly = (path, step) => d3.pairs(path).flatMap(([a, b]) => { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step)); return d3.range(n).map((i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) })
/** Number of the gate where a path first crosses the hub line, or -1. Some robots start inside a gate, already past the line. */
function wayOut(path) {
  const next = path.findIndex((p) => p.x >= GATE_X), a = path[next - 1], b = path[next]
  if (!b) return -1
  const y = a ? a.y + ((GATE_X - a.x) / (b.x - a.x)) * (b.y - a.y) : b.y
  return GATES.findIndex((g) => y >= g.y[0] && y < g.y[1])
}

/** The blue half and one metre more, because some robots cross the centre line. */
const startSide = (season) => ({ ...season, field: { ...season.field, lengthM: 2 * SEEN, elements: season.field.elements.filter((e) => e.key !== 'neutral_zone') } })

export function draw(el, rows, { season }) {
  const f = field(el, startSide(season), { half: 'blue', maxHeight: 560, margin: { bottom: 28 }, labels: { blue_hub: 'Hub', blue_tower: 'Tower' } }), small = f.w < 420
  const color = seq([0, LEVELS.at(-1) + 0.05], 'o'), path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(f.X(x * CELL), f.Y(y * CELL)) } }))
  rampLegend(f, color, { label: 'Robots that drove here', format: fmt.pct })
  f.defs.append('clipPath').attr('id', 'v2026-31').append('rect').attr('width', f.w).attr('height', f.h)
  const hills = f.base.append('g').style('pointer-events', 'auto').attr('clip-path', 'url(#v2026-31)').selectAll('path').data(rows).join('path').attr('d', (d) => path(d.area))
    .attr('fill', (d) => color(d.share)).attr('fill-opacity', 0.8).attr('stroke', 'var(--surface)').attr('stroke-width', 0.8)
  tip(hills, (d) => ({ title: `At least ${fmt.pct(d.share)} of robots`, rows: [['Drove within', '30 cm'], ['Auto runs', `${Math.ceil(d.share * d.paths)} or more of ${d.paths}`]] }))

  const { exits } = rows[0], all = d3.sum(exits, (e) => e.count)
  const gate = f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('g').data(exits).join('g').attr('transform', (d) => `translate(${f.X(GATE_X)},${f.Y(d.at)})`)
  gate.append('text').attr('class', 'halo strong').attr('y', 1).style('font-size', small ? '13px' : '17px').text((d) => fmt.pct(d.count / all))
  gate.append('text').attr('class', 'halo').attr('y', 15).text((d) => d.name)
  f.g.append('text').attr('class', 'soft').attr('y', f.h + 18).text(small ? 'Big numbers: way out of the zone, % of runs' : 'Big numbers: which way robots first left their zone, share of the runs that left it')
}

export function takeaway(rows) {
  const { exits, paths, peak } = rows[0], all = d3.sum(exits, (e) => e.count), trench = d3.sum(exits.filter((e) => e.name === 'Trench'), (e) => e.count)
  return `${fmt.pct(trench / all)} of the robots that left their zone first went out through a trench, the rest over a bump. Traffic is spread over many routes: even the busiest spot saw a robot in only ${fmt.pct(peak)} of the ${paths} auto runs.`
}
