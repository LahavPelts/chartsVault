// Robot design: what do the best robots have in common, and what did they do differently?
import { d3, frame, xAxis, yAxis, legend, refLine, swarm, tip, nearest, C, fmt, roomFor } from '../../lib/vault.js'
import { sortBy } from '../../lib/data.js'
import { M, table, state, set, f1, signed, pct, words, plural, fact, select, eventOptions, rows, chart, escape } from './shell.js'

const PICK = [C.s1, C.s2, C.s3]
export async function design(box, d) {
  const pits = Object.fromEntries(await Promise.all((d.s.pits ?? []).map(async (p) => [p.file, await table(d.year, p.file)]))), seen = M.observations(d.sheets, d.lineup)
  const every = M.levelled(M.designs(d.s, pits, d.teams, seen), d.teams), event = d.events.find((e) => e.id === state.event), here = event ? every.filter((r) => r.event === event.id) : M.oncePerTeam(every)
  const features = d.s.design.filter((q) => here.filter((r) => r.d[q.key] !== undefined && M.known(r.level)).length >= 8), feature = features.find((q) => q.key === state.fact) ?? features[0]
  const scope = event ? event.name : `all events of ${d.year}`, field = event ? event.teams : d.rate
  // a team's best event only, and its pit sheet from any event
  const facts = new Map(M.oncePerTeam(every).map((r) => [r.team, r])), best = [...new Map(sortBy(M.levelled(field, d.teams).filter((t) => M.known(t.level)), 'rating').map((t) => [t.team, t])).values()].sort((a, b) => b.rating - a.rating).slice(0, 10)
  const key = d.s.design.filter((q) => ['drivetrain', 'weight'].includes(q.key)), more = d.s.design.filter((q) => !['Drive', 'Size'].includes(q.group) && q.type !== 'number')

  // what sets a robot apart: abilities that few others have come first
  const rare = new Map(more.map((q) => { const v = every.filter((r) => r.d[q.key] !== undefined); return [q.key, (x) => v.filter((r) => String(r.d[q.key]) === String(x)).length / v.length] }))
  const most = Math.max(...here.map((r) => Object.keys(r.d).length)), teams = sortBy([...new Map(sortBy(here, 'level').map((r) => [r.team, r])).values()], 'level', 'desc'), asked = [...new Set(String(state.vs ?? '').split(',').filter(Boolean).map(Number))].map((t) => here.find((r) => r.team === t) ?? M.oncePerTeam(every).find((r) => r.team === t)).filter(Boolean)
  const described = teams.filter((r) => Object.keys(r.d).length > most / 2) // start with robots we know something about
  const chosen = (asked.length ? asked : described.slice(0, 1)).slice(0, 3); for (const t of described) { if (chosen.length >= (asked.length > 1 ? asked.length : 2)) break; if (!chosen.some((c) => c.team === t.team)) chosen.push(t) }
  const shared = M.whatTheBestShare(here, d.s.design)

  box.innerHTML = `<div class="choices">${select('event', 'Robots from', [{ value: '', label: 'All events together' }, ...eventOptions(d)], event?.id ?? '')}</div>
    <section class="stack"><h2>The best robots, and why</h2><p class="quiet">The ten highest ${d.rating} ratings of ${escape(scope)}${event ? '' : ', each team at its best event'}. “Better at” names the parts of the rating where the robot is furthest ahead of its field.</p>
      ${rows([{ label: 'Team' }, { label: d.rating, n: true }, { label: 'Ahead of its event', n: true }, 'Better at', ...key.map((q) => ({ label: q.label, n: q.type === 'number' })), ...(more.length ? ['What sets it apart'] : [])], best.map((t) => {
        const own = facts.get(t.team), why = M.reasons(t, d.rate.filter((q) => q.event === t.event), d.s.parts).slice(0, 2)
        return [`<a href="?${new URLSearchParams({ year: d.year, view: 'team', event: t.event, team: t.team })}">${t.team} ${escape(t.name ?? '')}</a>${event ? '' : `<br><span class="quiet">${escape(d.eventName(t.event))}</span>`}`, f1(t.rating), signed(t.level), why.map((r) => `${escape(r.label)} <span class="quiet">${f1(r.value)}, field ${f1(r.average)}</span>`).join('<br>'),
          ...key.map((q) => (own?.d[q.key] === undefined ? '<span class="quiet">not known</span>' : escape(fact(q, own.d[q.key])))), ...(more.length ? [more.filter((q) => own?.d[q.key] !== undefined && own.d[q.key] !== 0 && own.d[q.key] !== 'none').sort((a, b) => rare.get(a.key)(own.d[a.key]) - rare.get(b.key)(own.d[b.key])).slice(0, 4).map((q) => escape(q.type === 'yes' ? q.label : `${q.label}: ${words(own.d[q.key]).toLowerCase()}`)).join('<br>') || '<span class="quiet">not known</span>'] : [])]
      }), 'wide')}</section>
    ${here.length && features.length ? `
    <section class="stack"><h2>What the best robots share</h2><p class="quiet">How common a design choice is among the best quarter of the robots, and among the rest. Based on ${plural(here.length, 'robot')} with a pit sheet or enough scouting.</p>
      ${shared.length ? '<div class="panel"><div id="shared"></div></div>' : '<p>There are fewer than 20 robots with the same fact here, too few to compare. Choose all events together.</p>'}
      <p><strong>Read this with care.</strong> It shows what goes together, not what causes it. Teams with more money and practice choose modern parts and also drive better.</p></section>
    <section class="stack"><h2>Look at one design choice</h2><div class="choices">${select('fact', 'Design choice', groups(features), feature.key)}</div><p id="fact-text"></p><div class="panel"><div id="one"></div></div></section>
    <section class="stack"><h2>Compare robots</h2><div class="choices">${[0, 1, 2].map((i) => select(`vs${i}`, `Robot ${i + 1}`, [...(i ? [{ value: '', label: 'None' }] : []), ...withChosen(teams, chosen[i]).map((r) => ({ value: r.team, label: `${r.team} ${r.name}` }))], chosen[i]?.team ?? '')).join('')}</div><div id="versus"></div></section>` : '<section class="stack"><h2>Design facts</h2><p>There is no pit sheet or scouting for these robots. Choose all events together, or an event under “Scouted”.</p></section>'}`

  box.querySelector('#event').onchange = (e) => { set({ event: e.target.value }); design(box, d) }
  if (!here.length || !features.length) return
  if (shared.length) chart(box.querySelector('#shared'), (el) => dumbbells(el, shared.slice(0, 10)))
  const effect = M.designEffect(here, feature), one = box.querySelector('#one')
  box.querySelector('#fact-text').textContent = sentence(feature, effect, d)
  chart(one, (el) => (feature.type === 'number' ? scatter(el, feature, effect) : groupsOf(el, feature, effect)))
  box.querySelector('#fact').onchange = (e) => { const y = scrollY; set({ fact: e.target.value }); design(box, d).then(() => scrollTo(0, y)) }
  for (const i of [0, 1, 2]) box.querySelector(`#vs${i}`).onchange = () => { const y = scrollY; set({ vs: [0, 1, 2].map((k) => box.querySelector(`#vs${k}`).value).filter(Boolean).join(',') }); design(box, d).then(() => scrollTo(0, y)) }
  versus(box.querySelector('#versus'), d, chosen)
}
const withChosen = (teams, one) => { const all = [...teams].sort((a, b) => a.team - b.team); return one && !all.some((r) => r.team === one.team) ? [one, ...all] : all }
const groups = (features) => [...d3.group(features, (q) => q.group)].map(([group, g]) => ({ group, options: g.map((q) => ({ value: q.key, label: q.label })) }))
const value = (q, v) => (q.type === 'yes' ? (String(v) === '1' ? 'Yes' : 'No') : words(v))

function sentence(q, e, d) {
  const tail = ` (0 is the average robot of an event; +1 is one standard deviation better in ${d.rating})`
  if (q.type === 'number') {
    if (e.r === null) return 'Too few robots to see a pattern.'
    const size = Math.abs(e.r), sure = size > 2 / Math.sqrt(e.rows.length)
    return !sure ? `Among ${plural(e.rows.length, 'robot')} there is no clear link between ${lower(q.label)} and how good a robot is (correlation ${signed2(e.r)}).` : `Robots with more ${lower(q.label)} were ${size > 0.5 ? 'clearly' : 'a little'} ${e.r > 0 ? 'better' : 'worse'} on average (correlation ${signed2(e.r)}, ${plural(e.rows.length, 'robot')}).`
  }
  const g = e.groups.filter((x) => x.n >= 5); if (g.length < 2) return 'Fewer than two groups have five robots, so there is nothing to compare.'
  const a = g[0], b = g[g.length - 1], apart = a.low > b.high
  return `${value(q, a.value)}: ${signed(a.mean)} on average. ${value(q, b.value)}: ${signed(b.mean)}${tail}. ${apart ? 'The likely ranges do not touch, so this difference is probably real.' : 'The likely ranges overlap, so this difference can be luck.'}`
}
const lower = (label) => plainLower(label.replace(/ \(.*\)$/, ''))
const plainLower = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const signed2 = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2)

function dumbbells(el, list) {
  const narrow = el.clientWidth < 560, name = (w) => (w.feature.type === 'yes' ? w.feature.label : `${w.feature.label}: ${words(w.value).toLowerCase()}`), step = narrow ? 48 : 34
  const f = frame(el, { height: list.length * step + 40, margin: { top: 4, right: narrow ? 20 : 26, bottom: 34, left: narrow ? 10 : roomFor(list.map(name), { size: 12.5, max: 420 }) + 6 } }), x = d3.scaleLinear([0, 1], [0, f.w])
  xAxis(f, x, { format: fmt.pct, grid: true, label: 'Share of robots' })
  legend(f, [{ label: 'Best quarter', color: C.s2, shape: 'dot' }, { label: 'The rest', color: C.s1, shape: 'dot' }, { label: 'Thin line: can be luck', color: C.muted, shape: 'line' }])
  const g = f.g.append('g').selectAll('g').data(list).join('g').attr('transform', (_, i) => `translate(0,${i * step + (narrow ? 32 : step / 2)})`)
  g.append('text').attr('x', narrow ? 0 : -14).attr('y', narrow ? -14 : 4).attr('text-anchor', narrow ? 'start' : 'end').style('font-size', '12px').text(name)
  g.append('line').attr('x1', (w) => x(w.rest)).attr('x2', (w) => x(w.best)).attr('stroke', C.muted).attr('stroke-width', (w) => (w.sure ? 5 : 1.5))
  g.append('circle').attr('cx', (w) => x(w.rest)).attr('r', 6).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  g.append('circle').attr('cx', (w) => x(w.best)).attr('r', 7).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(g.append('rect').attr('y', -step / 2).attr('width', f.w).attr('height', step).attr('fill', 'transparent'), (w) => ({ title: name(w), rows: [[`Best quarter (${w.nBest})`, pct(w.best), C.s2], [`The rest (${w.nRest})`, pct(w.rest), C.s1], ['Likely real?', w.sure ? 'yes' : 'can be luck']] }))
}
function groupsOf(el, q, e) {
  const g = e.groups, narrow = el.clientWidth < 560, left = narrow ? 8 : roomFor([...g.map((x) => value(q, x.value)), '000 robots'], { size: 13, max: 230 }) + 6, r = e.rows.length > 250 ? 2.6 : 3.6
  const spread = d3.max(e.rows, (d) => Math.abs(d.level)), x0 = d3.scaleLinear([-spread, spread], [0, Math.max(10, el.clientWidth - left - 24)]), swarms = g.map((x) => swarm(x.rows, { pos: (d) => x0(d.level), r })), tall = swarms.map((s) => Math.max(46, 2 * d3.max(s, (d) => Math.abs(d.offset)) + 26)), top = tall.map((_, i) => d3.sum(tall.slice(0, i)))
  const f = frame(el, { height: d3.sum(tall) + 64, margin: { top: 18, right: 16, bottom: 46, left } }), x = d3.scaleLinear([-spread, spread], [0, f.w])
  xAxis(f, x, { label: 'Better than the average of its event (standard deviations)', format: (v) => (v > 0 ? `+${v}` : String(v).replace('-', '−')), grid: true })
  legend(f, [{ label: 'One robot', color: C.muted, shape: 'dot' }, { label: 'Average of the group, with its likely range', color: C.s2, shape: 'line' }])
  g.forEach((group, i) => {
    const at = top[i] + tall[i] / 2, k = f.g.append('g').attr('transform', `translate(0,${at})`)
    if (i) k.append('line').attr('x2', f.w).attr('y1', -tall[i] / 2).attr('y2', -tall[i] / 2).attr('stroke', C.grid)
    tip(k.selectAll('circle').data(swarms[i]).join('circle').attr('cx', (d) => x(d.level)).attr('cy', (d) => d.offset).attr('r', r).attr('fill', C.muted), (d) => ({ title: `${d.team} ${d.name}`, rows: [[q.label, value(q, group.value)], ['Rating', f1(d.rating)], ['Compared with its event', signed(d.level)]] }), { focus: false })
    if (group.low !== null) k.append('line').attr('x1', x(Math.max(-spread, group.low))).attr('x2', x(Math.min(spread, group.high))).attr('stroke', C.s2).attr('stroke-width', 4).attr('stroke-linecap', 'round')
    k.append('circle').attr('cx', x(group.mean)).attr('r', 6).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
    k.append('text').attr('class', narrow ? 'halo' : '').attr('x', narrow ? 0 : -12).attr('y', narrow ? -tall[i] / 2 + 13 : 0).attr('text-anchor', narrow ? 'start' : 'end').style('font-size', '12px').style('font-weight', 600).text(value(q, group.value) + (narrow ? ` (${group.n})` : ''))
    if (!narrow) k.append('text').attr('class', 'soft').attr('x', -12).attr('y', 14).attr('text-anchor', 'end').text(plural(group.n, 'robot'))
  })
}
function scatter(el, q, e) {
  const f = frame(el, { height: 380, margin: { left: 48 } }), v = e.rows.map((r) => r.d[q.key]), x = d3.scaleLinear(d3.extent(v), [8, f.w - 8]).nice(), y = d3.scaleLinear(d3.extent(e.rows, (r) => r.level), [f.h, 0]).nice()
  xAxis(f, x, { label: `${q.label}${q.unit ? ` (${q.unit})` : ''}` }); yAxis(f, y, { label: 'Better than its event', format: (t) => (t > 0 ? `+${t}` : String(t).replace('-', '−')) })
  refLine(f, { y: 0, scale: y, label: 'average robot' })
  if (e.fit) { const xs = d3.ticks(...d3.extent(v), 24); f.g.append('path').attr('d', d3.area((t) => x(t), (t) => y(e.fit.band(t)[0]), (t) => y(e.fit.band(t)[1]))(xs)).attr('fill', C.s2).attr('fill-opacity', 0.18); f.g.append('path').attr('d', d3.line((t) => x(t), (t) => y(e.fit.predict(t)))(xs)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2.5) }
  f.g.append('g').selectAll('circle').data(e.rows).join('circle').attr('cx', (r) => x(r.d[q.key])).attr('cy', (r) => y(r.level)).attr('r', 4.5).attr('fill', C.s1).attr('fill-opacity', 0.75).attr('stroke', C.surface)
  nearest(f, e.rows, { x: (r) => x(r.d[q.key]), y: (r) => y(r.level) }, (r) => ({ title: `${r.team} ${r.name}`, rows: [[q.label, fact(q, r.d[q.key])], ['Rating', f1(r.rating)], ['Compared with its event', signed(r.level)]] }))
}

const inches = (r, k) => (r.d[k] === undefined ? null : r.d[k])
function versus(el, d, chosen) {
  const known = d.s.design.filter((q) => chosen.some((r) => r.d[q.key] !== undefined)), size = (r) => { const bumpers = M.known(inches(r, 'lengthBumpers')) || M.known(inches(r, 'widthBumpers')); return { w: inches(r, 'widthBumpers') ?? inches(r, 'width'), l: inches(r, 'lengthBumpers') ?? inches(r, 'length'), bumpers } }
  const drawable = chosen.filter((r) => { const s = size(r); return s.w && s.l }), parts = d.s.parts.filter((p) => chosen.some((r) => M.known(r.info?.[p.key])))
  const caption = `Seen from above at the same scale${drawable.some((r) => size(r).bumpers) ? '. A thick edge means the size includes bumpers' : /(no|without) bumpers/.test(d.s.design.find((q) => q.key === 'width')?.label) ? ', without bumpers' : '. The form does not say if bumpers are included'}.`
  const same = (q) => new Set(chosen.map((r) => r.d[q.key]).filter((v) => v !== undefined)).size < 2
  el.innerHTML = `${drawable.length ? '<div class="panel"><div id="outline"></div><p class="quiet">' + caption + '</p></div>' : ''}
    ${rows([{ label: '' }, ...chosen.map((r) => ({ label: `${r.team} ${escape(r.name)}` }))], [
      [`<strong>${d.rating}</strong>`, ...chosen.map((r) => `<strong>${f1(r.rating)}</strong>${M.known(r.level) ? ` <span class="quiet">${signed(r.level)} at ${escape(d.eventName(r.event))}</span>` : ''}`)],
      ...parts.slice(0, 8).map((p) => [`${escape(p.label)} <span class="quiet">${p.unit}</span>`, ...chosen.map((r) => { const v = r.info?.[p.key], top = Math.max(...chosen.map((c) => c.info?.[p.key] ?? -Infinity)); return M.known(v) ? (v === top && chosen.length > 1 ? `<strong>${f1(v)}</strong>` : f1(v)) : '–' })]),
      ...known.map((q) => [`${escape(q.label)}${same(q) ? '' : ' <span class="differs">differs</span>'}`, ...chosen.map((r) => (r.d[q.key] === undefined ? '<span class="quiet">not known</span>' : escape(fact(q, r.d[q.key]))))]),
    ], 'wide')}`
  if (drawable.length) chart(el.querySelector('#outline'), (node) => {
    const most = d3.max(drawable, (r) => Math.max(size(r).w, size(r).l)), narrow = node.clientWidth < 520, f = frame(node, { height: narrow ? 250 : 300, margin: { top: 10, right: 10, bottom: 10, left: 10 } }), each = f.w / drawable.length, k = Math.min((f.h - 6) / most, (each - 24) / most)
    drawable.forEach((r, i) => {
      const s = size(r), g = f.g.append('g').attr('transform', `translate(${each * (i + 0.5)},${f.h / 2})`), w = s.w * k, l = s.l * k
      g.append('rect').attr('x', -w / 2).attr('y', -l / 2).attr('width', w).attr('height', l).attr('rx', 5).attr('fill', PICK[chosen.indexOf(r)]).attr('fill-opacity', 0.16).attr('stroke', PICK[chosen.indexOf(r)]).attr('stroke-width', s.bumpers ? 6 : 2)
      g.append('path').attr('d', `M0,${-l / 2 + 26}l-8,11h16z`).attr('fill', C.ink2)
      g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 5).style('font-size', '14px').text(r.team)
      g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 21).text(`${f1(s.w)} × ${f1(s.l)} in`)
      if (r.d.weight !== undefined) g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 36).text(`${f1(r.d.weight)} lb`)
    })
  })
}
