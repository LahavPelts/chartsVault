// The maths behind the charts. Every function takes plain arrays of numbers and skips blanks.
const nums = (a) => Array.from(a).filter((v) => v !== null && v !== undefined && v !== '' && Number.isFinite(+v)).map(Number)

// ───────────── describing one column ─────────────
export const sum = (a) => nums(a).reduce((s, v) => s + v, 0)
export const mean = (a) => { const v = nums(a); return v.length ? sum(v) / v.length : NaN }
/** p from 0 to 1, with straight-line interpolation (same as numpy and Excel's PERCENTILE.INC). */
export function quantile(a, p) {
  const v = nums(a).sort((x, y) => x - y)
  if (!v.length) return NaN
  const i = (v.length - 1) * p, lo = Math.floor(i)
  return v[lo] + (i - lo) * ((v[lo + 1] ?? v[lo]) - v[lo])
}
export const median = (a) => quantile(a, 0.5)
export const min = (a) => Math.min(...nums(a))
export const max = (a) => Math.max(...nums(a))
/** Sample variance and standard deviation (divide by n - 1). */
export const variance = (a) => { const v = nums(a), m = mean(v); return v.length > 1 ? sum(v.map((x) => (x - m) ** 2)) / (v.length - 1) : NaN }
export const sd = (a) => Math.sqrt(variance(a))
export const sem = (a) => sd(a) / Math.sqrt(nums(a).length)
export const iqr = (a) => quantile(a, 0.75) - quantile(a, 0.25)
/** Median absolute deviation, scaled so it matches sd for bell-shaped data. One crazy match cannot move it much. */
export const mad = (a) => { const m = median(a); return 1.4826 * median(nums(a).map((v) => Math.abs(v - m))) }
/** Weighted mean; blanks in either list are skipped. */
export const weightedMean = (a, w) => { let s = 0, t = 0; a.forEach((v, i) => { if (Number.isFinite(v) && Number.isFinite(w[i])) { s += v * w[i]; t += w[i] } }); return t ? s / t : NaN }
/** The five numbers of a box plot, whiskers at the last point inside 1.5 IQR, and the points beyond. */
export function boxStats(a) {
  const v = nums(a).sort((x, y) => x - y), q1 = quantile(v, 0.25), q3 = quantile(v, 0.75), lo = q1 - 1.5 * (q3 - q1), hi = q3 + 1.5 * (q3 - q1)
  const inside = v.filter((x) => x >= lo && x <= hi)
  return { min: v[0], max: v[v.length - 1], q1, median: median(v), q3, low: inside[0], high: inside[inside.length - 1], outliers: v.filter((x) => x < lo || x > hi), n: v.length }
}
/** Share of a total held by the biggest contributors: 0 = perfectly even, 1 = one robot does everything. */
export function gini(a) { const v = nums(a).sort((x, y) => x - y), n = v.length, t = sum(v); return t ? (2 * v.reduce((s, x, i) => s + (i + 1) * x, 0)) / (n * t) - (n + 1) / n : 0 }

// ───────────── putting columns on one scale ─────────────
export const zScores = (a) => { const m = mean(a), s = sd(a); return Array.from(a, (v) => (s ? (v - m) / s : 0)) }
export const minMax = (a) => { const lo = min(a), hi = max(a); return Array.from(a, (v) => (hi > lo ? (v - lo) / (hi - lo) : 0.5)) }
/** Percentile of each value among all values, 0 to 1. Ties share the middle. */
export function percentRanks(a) {
  const v = nums(a).sort((x, y) => x - y), n = v.length
  return Array.from(a, (x) => { if (!Number.isFinite(x)) return NaN; let below = 0, same = 0; for (const y of v) { if (y < x) below++; else if (y === x) same++ } return n > 1 ? (below + (same - 1) / 2) / (n - 1) : 0.5 })
}

// ───────────── two columns ─────────────
export function correlation(a, b) {
  const p = a.map((v, i) => [v, b[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), mx = mean(p.map((q) => q[0])), my = mean(p.map((q) => q[1]))
  let xy = 0, xx = 0, yy = 0
  for (const [x, y] of p) { xy += (x - mx) * (y - my); xx += (x - mx) ** 2; yy += (y - my) ** 2 }
  return xx && yy ? xy / Math.sqrt(xx * yy) : 0
}
/** Rank correlation: do the two columns put teams in the same order? */
export const spearman = (a, b) => correlation(percentRanks(a), percentRanks(b))
/** Best straight line. Returns { slope, intercept, r2, predict(x), band(x) } where band is the 95% range of the line itself. */
export function linearFit(xs, ys) {
  const p = xs.map((v, i) => [v, ys[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), n = p.length
  const mx = mean(p.map((q) => q[0])), my = mean(p.map((q) => q[1])), sxx = sum(p.map(([x]) => (x - mx) ** 2))
  const slope = sxx ? sum(p.map(([x, y]) => (x - mx) * (y - my))) / sxx : 0, intercept = my - slope * mx, predict = (x) => intercept + slope * x
  const sse = sum(p.map(([x, y]) => (y - predict(x)) ** 2)), sst = sum(p.map(([, y]) => (y - my) ** 2)), se = Math.sqrt(sse / Math.max(1, n - 2)), t = tValue(n - 2)
  return { slope, intercept, r2: sst ? 1 - sse / sst : 0, se, n, predict, band: (x) => { const e = t * se * Math.sqrt(1 / n + (x - mx) ** 2 / (sxx || 1)); return [predict(x) - e, predict(x) + e] } }
}
/** Solves A x = b for a square A (Gaussian elimination with pivoting). */
export function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    if (Math.abs(M[c][c]) < 1e-12) continue
    for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; if (k) for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j] }
  }
  const x = Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = Math.abs(M[i][i]) < 1e-12 ? 0 : s / M[i][i] }
  return x
}
/** Least squares with several inputs. X is a list of rows; a column of ones is added for the intercept (first coefficient). */
export function multiFit(X, y, { ridge = 0 } = {}) {
  const Z = X.map((r) => [1, ...r]), k = Z[0].length, A = Array.from({ length: k }, () => Array(k).fill(0)), b = Array(k).fill(0)
  Z.forEach((r, i) => { for (let a = 0; a < k; a++) { b[a] += r[a] * y[i]; for (let c = 0; c < k; c++) A[a][c] += r[a] * r[c] } })
  for (let i = 1; i < k; i++) A[i][i] += ridge
  const coef = solve(A, b), predict = (r) => coef[0] + r.reduce((s, v, i) => s + v * coef[i + 1], 0), m = mean(y)
  return { coef, predict, r2: 1 - sum(y.map((v, i) => (v - predict(X[i])) ** 2)) / sum(y.map((v) => (v - m) ** 2)) }
}
/** Probability of a yes/no outcome from one or more inputs. Returns { coef, predict(row) }. */
export function logisticFit(X, y, { steps = 25, ridge = 1e-3 } = {}) {
  const Z = X.map((r) => [1, ...[r].flat()]), k = Z[0].length
  let w = Array(k).fill(0)
  for (let s = 0; s < steps; s++) {
    const A = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? ridge : 0))), g = w.map((v) => -ridge * v)
    Z.forEach((r, i) => { const p = logistic(r.reduce((t, v, j) => t + v * w[j], 0)), q = Math.max(1e-6, p * (1 - p)); for (let a = 0; a < k; a++) { g[a] += (y[i] - p) * r[a]; for (let c = 0; c < k; c++) A[a][c] += q * r[a] * r[c] } })
    const d = solve(A, g); w = w.map((v, i) => v + d[i]); if (Math.max(...d.map(Math.abs)) < 1e-8) break
  }
  return { coef: w, predict: (r) => logistic([1, ...[r].flat()].reduce((t, v, j) => t + v * w[j], 0)) }
}
export const logistic = (x) => 1 / (1 + Math.exp(-x))
/** Smooth curve through noisy points: a small weighted line around each x. span = share of points used each time. */
export function loess(xs, ys, { span = 0.5, at = xs } = {}) {
  const p = xs.map((v, i) => [v, ys[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), k = Math.max(3, Math.ceil(span * p.length))
  return at.map((x0) => {
    const near = p.map(([x, y]) => ({ x, y, d: Math.abs(x - x0) })).sort((a, b) => a.d - b.d).slice(0, k), D = (near[near.length - 1].d || 1) * 1.0001
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0
    for (const q of near) { const w = (1 - (q.d / D) ** 3) ** 3, u = q.x - x0; sw += w; sx += w * u; sy += w * q.y; sxx += w * u * u; sxy += w * u * q.y }
    const det = sw * sxx - sx * sx
    return Math.abs(det) < 1e-9 ? sy / sw : (sxx * sy - sx * sxy) / det
  })
}

// ───────────── shape of a distribution ─────────────
/** Smooth density curve: kde(values)(x). Bandwidth picks itself unless you pass one. */
export function kde(a, bandwidth) {
  const v = nums(a), s = Math.min(sd(v) || Infinity, iqr(v) / 1.34 || Infinity), h = bandwidth ?? (Number.isFinite(s) && s > 0 ? 0.9 * s * v.length ** -0.2 : 1)
  const f = (x) => v.reduce((t, xi) => t + Math.exp(-0.5 * ((x - xi) / h) ** 2), 0) / (v.length * h * Math.sqrt(2 * Math.PI))
  f.bandwidth = h
  return f
}
/** Share of values at or below each value, as steps: [{ x, p }] */
export const ecdf = (a) => { const v = nums(a).sort((x, y) => x - y); return v.map((x, i) => ({ x, p: (i + 1) / v.length })).filter((d, i) => i === v.length - 1 || v[i + 1] !== d.x) }
export const normalPdf = (x, m = 0, s = 1) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI))
export function normalCdf(x, m = 0, s = 1) { const z = (x - m) / (s * Math.SQRT2), t = 1 / (1 + 0.3275911 * Math.abs(z)), e = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z); return 0.5 * (1 + (z < 0 ? -e : e)) }
/** Inverse of normalCdf: the z that leaves share p below it. */
export function normalInv(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const tail = (q) => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  if (p <= 0) return -Infinity; if (p >= 1) return Infinity
  if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p))); if (p > 0.97575) return -tail(Math.sqrt(-2 * Math.log(1 - p)))
  const q = p - 0.5, r = q * q
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}
/** 95% t multiplier for small samples (df = matches - 1). */
export const tValue = (df) => { const t = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042]; return df < 1 ? NaN : df <= 30 ? t[Math.floor(df) - 1] : 1.96 + 2.4 / df }

// ───────────── how sure are we? ─────────────
/** 95% range for a mean: { mean, low, high } */
export const meanInterval = (a) => { const v = nums(a), m = mean(v), e = tValue(v.length - 1) * sem(v); return { mean: m, low: m - e, high: m + e, n: v.length } }
/** 95% range for a success rate (Wilson). Behaves well for 3 out of 3. */
export function rateInterval(hits, tries, z = 1.96) { if (!tries) return { rate: NaN, low: 0, high: 1 }; const p = hits / tries, d = 1 + z * z / tries, c = (p + z * z / (2 * tries)) / d, e = (z * Math.sqrt(p * (1 - p) / tries + z * z / (4 * tries * tries))) / d; return { rate: p, low: Math.max(0, c - e), high: Math.min(1, c + e) } }
/** Repeatable random numbers: the same seed always gives the same chart. */
export function random(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export const randomNormal = (rng, m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng())
/** Re-samples your own data to see how much any statistic wobbles: { value, low, high, samples } */
export function bootstrap(a, stat = mean, { times = 1000, seed = 1, level = 0.95 } = {}) { const v = nums(a), r = random(seed), s = Array.from({ length: times }, () => stat(v.map(() => v[Math.floor(r() * v.length)]))); return { value: stat(v), low: quantile(s, (1 - level) / 2), high: quantile(s, 1 - (1 - level) / 2), samples: s } }
/** Pulls averages from few matches toward the event average; `k` is how many matches the event average counts for. */
export const shrink = (teamMean, n, overall, k = 3) => (n * teamMean + k * overall) / (n + k)

// ───────────── FRC ratings ─────────────
/** OPR-style ratings from alliance rows [{ teams: [a, b, c], score }]: each team's share of the score by least squares. */
export function opr(alliances, field = 'score', { ridge = 1e-6 } = {}) {
  const teams = [...new Set(alliances.flatMap((r) => r.teams))], at = new Map(teams.map((t, i) => [t, i])), n = teams.length
  const A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0)
  for (const r of alliances) for (const s of r.teams) { const i = at.get(s); b[i] += r[field]; for (const t of r.teams) A[i][at.get(t)]++ }
  for (let i = 0; i < n; i++) A[i][i] += ridge
  const x = solve(A, b)
  return new Map(teams.map((t, i) => [t, x[i]]))
}
/** Chance that A beats B when both scores are bell-shaped. */
export const winChance = (meanA, sdA, meanB, sdB) => normalCdf((meanA - meanB) / Math.sqrt(sdA ** 2 + sdB ** 2))
/** Elo update after one match: returns the points A gains (B loses the same). */
export const eloChange = (ratingA, ratingB, resultA, k = 32) => k * (resultA - 1 / (1 + 10 ** ((ratingB - ratingA) / 400)))

// ───────────── finding structure ─────────────
/** Principal components of rows of numbers (each column is standardised first): { scores, loadings, explained } */
export function pca(rows, dims = 2) {
  const cols = rows[0].map((_, j) => zScores(rows.map((r) => r[j]))), X = rows.map((_, i) => cols.map((c) => c[i])), k = cols.length
  let A = cols.map((a) => cols.map((b) => sum(a.map((v, i) => v * b[i])) / (rows.length - 1)))
  const V = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => +(i === j)))
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0
    for (let p = 0; p < k; p++) for (let q = p + 1; q < k; q++) {
      off += A[p][q] ** 2; if (Math.abs(A[p][q]) < 1e-12) continue
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c
      for (let i = 0; i < k; i++) { const x = A[i][p], y = A[i][q]; A[i][p] = c * x - s * y; A[i][q] = s * x + c * y }
      for (let i = 0; i < k; i++) { const x = A[p][i], y = A[q][i]; A[p][i] = c * x - s * y; A[q][i] = s * x + c * y }
      for (let i = 0; i < k; i++) { const x = V[i][p], y = V[i][q]; V[i][p] = c * x - s * y; V[i][q] = s * x + c * y }
    }
    if (off < 1e-16) break
  }
  const order = A.map((_, i) => i).sort((a, b) => A[b][b] - A[a][a]), total = sum(A.map((r, i) => r[i]))
  const loadings = order.slice(0, dims).map((c) => { const v = V.map((r) => r[c]), s = Math.sign(v.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0)) || 1; return v.map((x) => x * s) })
  return { loadings, scores: X.map((r) => loadings.map((l) => r.reduce((s, v, i) => s + v * l[i], 0))), explained: order.map((i) => A[i][i] / total) }
}
export const distance = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0))
/** Groups rows of numbers into k kinds: { labels, centers }. Standardise the columns first. */
export function kmeans(rows, k, { seed = 1, tries = 12 } = {}) {
  const r = random(seed); let best = null
  for (let t = 0; t < tries; t++) {
    let centers = [rows[Math.floor(r() * rows.length)]]
    while (centers.length < k) { const d = rows.map((x) => Math.min(...centers.map((c) => distance(x, c) ** 2))); let u = r() * sum(d), i = 0; while (i < d.length - 1 && (u -= d[i]) > 0) i++; centers.push(rows[i]) }
    let labels = []
    for (let step = 0; step < 50; step++) {
      const next = rows.map((x) => centers.reduce((b, c, i) => (distance(x, c) < distance(x, centers[b]) ? i : b), 0)); const same = next.every((v, i) => v === labels[i]); labels = next; if (same) break
      centers = centers.map((c, i) => { const m = rows.filter((_, j) => labels[j] === i); return m.length ? c.map((_, j) => mean(m.map((x) => x[j]))) : c })
    }
    const cost = sum(rows.map((x, i) => distance(x, centers[labels[i]]) ** 2)); if (!best || cost < best.cost) best = { cost, labels, centers }
  }
  return best
}
/** Tree of similar rows (average linkage): { left, right, height, items }. Leaves have an index. */
export function cluster(rows) {
  let nodes = rows.map((_, i) => ({ index: i, items: [i], height: 0 })); const D = rows.map((a) => rows.map((b) => distance(a, b)))
  while (nodes.length > 1) {
    let best = [Infinity, 0, 1]
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { let s = 0; for (const a of nodes[i].items) for (const b of nodes[j].items) s += D[a][b]; s /= nodes[i].items.length * nodes[j].items.length; if (s < best[0]) best = [s, i, j] }
    const [height, i, j] = best, m = { left: nodes[i], right: nodes[j], height, items: [...nodes[i].items, ...nodes[j].items] }; nodes = nodes.filter((_, x) => x !== i && x !== j).concat(m)
  }
  return nodes[0]
}
