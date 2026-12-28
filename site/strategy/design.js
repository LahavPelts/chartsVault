// Robot design: what do the best robots have in common, and what did they do differently?
import { d3, frame, xAxis, yAxis, legend, refLine, swarm, tip, nearest, C, fmt, roomFor } from '../../lib/vault.js'
import { sortBy } from '../../lib/data.js'
import { calm } from '../motion.js'
import { M, table, state, set, f1, pct, words, plural, fact, select, eventOptions, rows, chart, choices, parts, escape } from './shell.js'

// how far a robot is from the average of its event, in standard deviations, said in words
const LEVELS = new Map([[-2, 'Far below'], [-1, 'Below'], [0, 'Average robot'], [1, 'Above'], [2, 'Far above']]), WIDE = [-2, -1, 0, 1, 2]
const PICK = [C.s1, C.s2, C.s3]
const PARTS = [['best', 'The best robots'], ['share', 'What they share'], ['compare', 'Compare']]
export async function design(box, d) {
  const pits = Object.fromEntries(await Promise.all((d.s.pits ?? []).map(async (p) => [p.file, await table(d.year, p.file)]))), seen = M.observations(d.sheets, d.lineup)
  const every = M.levelled(M.designs(d.s, pits, d.teams, seen), d.teams), event = d.events.find((e) => e.id === state.from), here = event ? every.filter((r) => r.event === event.id) : M.oncePerTeam(every)
  const features = d.s.design.filter((q) => here.filter((r) => r.d[q.key] !== undefined && M.known(r.level)).length >= 8), part = PARTS.some(([k]) => k === state.part) ? state.part : 'best'
  const picks = choices(d, select('event', 'Robots from', [{ value: '', label: 'All events together' }, ...eventOptions(d)], event?.id ?? ''))
  box.innerHTML = `${parts(PARTS, part)}<div id="part"></div>`
  const none = '<h3>Nobody wrote down these robots</h3><p>There is no pit sheet or scouting for these robots. Choose “All events together”, or an event under “Scouted”.</p>'
  const show = { best: (el) => best(el, d, event, every), share: (el) => (features.length ? shared(el, d, here, features) : (el.innerHTML = none)), compare: (el) => (features.length ? compare(el, d, here, every) : (el.innerHTML = none)) }
  const go = (k) => { const el = box.querySelector('#part'); el.innerHTML = ''; show[k](el); for (const b of box.querySelectorAll('[data-part]')) b.setAttribute('aria-pressed', b.dataset.part === k) }
  go(part)
  for (const b of box.querySelectorAll('[data-part]')) b.onclick = () => { set({ part: b.dataset.part }, { page: true }); go(b.dataset.part) }
  picks.querySelector('#event').onchange = (e) => { set({ from: e.target.value, vs: null }); design(box, d) }
}

/** The highest ratings, one line of reasons each. */
function best(el, d, event, every) {
  // a team's best event only, and its pit sheet from any event
  const facts = new Map(M.oncePerTeam(every).map((r) => [r.team, r])), top = [...new Map(sortBy(M.levelled(event ? event.teams : d.rate, d.teams).filter((t) => M.known(t.level)), 'rating').map((t) => [t.team, t])).values()].sort((a, b) => b.rating - a.rating).slice(0, 10)
  const built = ['drivetrain', 'weight'].map((k) => d.s.design.find((q) => q.key === k)).filter(Boolean)
  const draw = (all) => {
    el.innerHTML = `<section class="stack"><h3>The best robots ${event ? `at ${escape(event.name)}` : `of ${d.year}`}</h3><p class="quiet">Sorted by ${d.rating}: the points a robot adds to its alliance in one match.</p>
      <ol class="top">${(all ? top : top.slice(0, 5)).map((t, i) => {
        const own = facts.get(t.team), why = M.reasons(t, d.rate.filter((q) => q.event === t.event), d.s.parts).slice(0, 2), body = built.filter((q) => own?.d[q.key] !== undefined).map((q) => fact(q, own.d[q.key]))
        return `<li><b class="rank">${i + 1}</b><div><a href="?${new URLSearchParams({ year: d.year, view: 'team', event: t.event, team: t.team })}">${t.team} ${escape(t.name ?? '')}</a><p>Best at ${why.map((r) => `<strong>${escape(lower(r.label))}</strong>`).join(' and ')}.</p>${body.length ? `<p class="quiet">${escape(body.join(', '))}</p>` : ''}</div><div class="score"><b>${f1(t.rating)}</b><i style="--v:${Math.round(100 * t.rating / top[0].rating)}%"></i></div></li>`
      }).join('')}</ol>${top.length > 5 ? `<p><button class="btn" type="button" id="more">${all ? 'Show the first 5' : 'Show 10'}</button></p>` : ''}</section>`
    if (el.querySelector('#more')) el.querySelector('#more').onclick = () => { draw(!all); el.querySelector('#more').focus({ preventScroll: true }) }
  }
  draw(false)
}

/** What the best quarter has more often than the others, then one choice up close. */
function shared(el, d, here, features) {
  const all = M.whatTheBestShare(here, d.s.design), one = new Map(), name = (w) => (w.feature.type === 'yes' ? w.feature.label : `${w.feature.label}: ${words(w.value).toLowerCase()}`)
  for (const w of all) if (w.sure && w.gap > 0 && !one.has(w.feature.key)) one.set(w.feature.key, w) // the clearest answer of each design choice
  const clear = [...one.values()], list = clear.slice(0, clear.length >= 6 ? 6 : 3), feature = features.find((q) => q.key === state.fact) ?? features.find((q) => q.key === list[0]?.feature.key) ?? features[0]
  el.innerHTML = `<section class="stack"><h3>What do the best robots have that others do not?</h3><p class="quiet">The best quarter of ${plural(here.length, 'robot')}, next to all the others. Click one to see every robot.</p>
      ${list.length ? `<div class="pairs">${list.map((w) => `<button type="button" data-fact="${w.feature.key}" aria-pressed="${w.feature === feature}"><strong>${escape(name(w))}</strong><span class="pair best"><i style="--v:${Math.round(100 * w.best)}%"></i><b>${pct(w.best)}</b> of the best</span><span class="pair"><i style="--v:${Math.round(100 * w.rest)}%"></i><b>${pct(w.rest)}</b> of the others</span></button>`).join('')}</div>` : '<p>No difference is clear enough to be more than luck here. Choose “All events together” to compare more robots.</p>'}
      <p class="note">This shows what goes together, not what causes it. Strong teams also practise more.</p></section>
    <section class="checks" id="closer"></section>`
  const closer = (q, move) => {
    const at = el.querySelector('#closer'), effect = M.designEffect(here, q)
    at.innerHTML = `<details${move || state.fact ? ' open' : ''}><summary>Look at any design choice, robot by robot</summary><div class="inside"><div class="choices">${select('fact', 'Design choice', groups(features), q.key)}</div><p id="fact-text"></p><div id="one"></div><p class="quiet">Only the ${plural(effect.rows.length, 'robot')} we know this about.</p></div></details>`
    at.querySelector('#fact-text').textContent = sentence(q, effect)
    chart(at.querySelector('#one'), (c) => (q.type === 'number' ? scatter(c, q, effect) : groupsOf(c, q, effect)))
    at.querySelector('#fact').onchange = (e) => { set({ fact: e.target.value }); closer(features.find((f) => f.key === e.target.value), true); at.querySelector('#fact').focus({ preventScroll: true }) }
    for (const b of el.querySelectorAll('[data-fact]')) b.setAttribute('aria-pressed', !!(move || state.fact) && b.dataset.fact === q.key)
  }
  closer(feature)
  for (const b of el.querySelectorAll('[data-fact]')) b.onclick = () => { set({ fact: b.dataset.fact }); closer(d.s.design.find((q) => q.key === b.dataset.fact), true); el.querySelector('#closer').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }) }
}

/** Two robots (or three) next to each other. */
function compare(el, d, here, every) {
  const most = Math.max(...here.map((r) => Object.keys(r.d).length)), teams = sortBy([...new Map(sortBy(here, 'level').map((r) => [r.team, r])).values()], 'level', 'desc'), described = teams.filter((r) => Object.keys(r.d).length > most / 2) // start with robots we know something about
  const asked = [...new Set(String(state.vs ?? '').split(',').filter(Boolean).map(Number))].map((t) => here.find((r) => r.team === t) ?? M.oncePerTeam(every).find((r) => r.team === t)).filter(Boolean).slice(0, 3), chosen = [...asked]
  for (const t of described) { if (chosen.length >= 2) break; if (!chosen.some((c) => c.team === t.team)) chosen.push(t) }
  // the same rating as in the list of the best robots
  if (!state.from) for (const [i, r] of chosen.entries()) { const b = d3.greatest(d.rate.filter((q) => q.team === r.team && M.known(q.rating)), (q) => q.rating); if (b) chosen[i] = { ...r, rating: b.rating, info: b } }
  const slots = chosen.length > 2 || state.third ? 3 : 2
  el.innerHTML = `<section class="stack"><h3>How do these robots differ?</h3><div class="choices">${d3.range(slots).map((i) => select(`vs${i}`, `Robot ${i + 1}`, [...(i > 1 ? [{ value: '', label: 'Nobody' }] : []), ...withChosen(teams, chosen[i]).map((r) => ({ value: r.team, label: `${r.team} ${r.name}` }))], chosen[i]?.team ?? '')).join('')}${slots < 3 ? '<button class="btn" type="button" id="third">Add a third</button>' : ''}</div><div id="versus" class="stack"></div></section>`
  for (const i of d3.range(slots)) el.querySelector(`#vs${i}`).onchange = () => { delete state.third; set({ vs: d3.range(slots).map((k) => el.querySelector(`#vs${k}`).value).filter(Boolean).join(',') }); compare(el, d, here, every); el.querySelector(`#vs${i}`)?.focus({ preventScroll: true }) }
  if (el.querySelector('#third')) el.querySelector('#third').onclick = () => { state.third = '1'; compare(el, d, here, every); delete state.third; el.querySelector('#vs2').focus({ preventScroll: true }) }
  versus(el.querySelector('#versus'), d, chosen, false)
}
const near = (v) => LEVELS.get(Math.max(-2, Math.min(2, Math.round(v)))).toLowerCase()
const withChosen = (teams, one) => { const all = [...teams].sort((a, b) => a.team - b.team); return one && !all.some((r) => r.team === one.team) ? [one, ...all] : all }
const groups = (features) => [...d3.group(features, (q) => q.group)].map(([group, g]) => ({ group, options: g.map((q) => ({ value: q.key, label: q.label })) }))
const value = (q, v) => (q.type === 'yes' ? (String(v) === '1' ? 'Yes' : 'No') : words(v))

/** What a chart of one design choice says, in words. */
function sentence(q, e) {
  if (q.type === 'number') {
    if (e.r === null) return 'Too few robots to see a pattern.'
    const size = Math.abs(e.r), sure = size > 2 / Math.sqrt(e.rows.length)
    return !sure ? `We see no clear link between ${lower(q.label)} and how good a robot is (${plural(e.rows.length, 'robot')}).` : `Robots with more ${lower(q.label)} were ${size > 0.5 ? 'clearly' : 'a little'} ${e.r > 0 ? 'better' : 'worse'} on average (${plural(e.rows.length, 'robot')}).`
  }
  const g = [...e.groups].filter((x) => x.n >= 5).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => b.mean - a.mean); if (g.length < 2) return 'Fewer than two groups have five robots, so there is nothing to compare.'
  const [a, b] = g, title = q.type === 'yes' ? `Robots that do this were ${a.value === '1' ? 'better' : 'worse'} on average than the others.` : `${value(q, a.value)} robots were better on average than ${value(q, b.value).toLowerCase()} robots.`
  return `${title} ${a.low > b.high ? 'The difference is probably real.' : 'The difference is small enough to be luck.'}`
}
const lower = (label) => plainLower(label.replace(/ \(.*\)$/, ''))
const plainLower = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)

function groupsOf(el, q, e) {
  const g = e.groups, narrow = el.clientWidth < 560, left = narrow ? 8 : roomFor([...g.map((x) => value(q, x.value)), '000 robots'], { size: 13, max: 230 }) + 6, r = e.rows.length > 250 ? 2.6 : 3.6
  const spread = d3.max(e.rows, (d) => Math.abs(d.level)), x0 = d3.scaleLinear([-spread, spread], [0, Math.max(10, el.clientWidth - left - 24)]), swarms = g.map((x) => swarm(x.rows, { pos: (d) => x0(d.level), r })), tall = swarms.map((s) => Math.max(46, 2 * d3.max(s, (d) => Math.abs(d.offset)) + 26)), top = tall.map((_, i) => d3.sum(tall.slice(0, i)))
  const f = frame(el, { height: d3.sum(tall) + 64, margin: { top: 18, right: 16, bottom: 46, left } }), x = d3.scaleLinear([-spread, spread], [0, f.w])
  xAxis(f, x, { label: 'Compared with the other robots at its event', values: (narrow ? [-2, 0, 2] : WIDE).filter((v) => Math.abs(v) <= spread), format: (v) => LEVELS.get(v), grid: true })
  legend(f, [{ label: 'One robot', color: C.muted, shape: 'dot' }, { label: 'Average of the group', color: C.s2, shape: 'line' }])
  g.forEach((group, i) => {
    const at = top[i] + tall[i] / 2, k = f.g.append('g').attr('transform', `translate(0,${at})`)
    if (i) k.append('line').attr('x2', f.w).attr('y1', -tall[i] / 2).attr('y2', -tall[i] / 2).attr('stroke', C.grid)
    tip(k.selectAll('circle').data(swarms[i]).join('circle').attr('cx', (d) => x(d.level)).attr('cy', (d) => d.offset).attr('r', r).attr('fill', C.muted), (d) => ({ title: `${d.team} ${d.name}`, rows: [[q.label, value(q, group.value)], ['Rating', f1(d.rating)], ['Compared with its event', near(d.level)]] }), { focus: false })
    if (group.low !== null) k.append('line').attr('x1', x(Math.max(-spread, group.low))).attr('x2', x(Math.min(spread, group.high))).attr('stroke', C.s2).attr('stroke-width', 4).attr('stroke-linecap', 'round')
    k.append('circle').attr('cx', x(group.mean)).attr('r', 6).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
    k.append('text').attr('class', narrow ? 'halo' : '').attr('x', narrow ? 0 : -12).attr('y', narrow ? -tall[i] / 2 + 13 : 0).attr('text-anchor', narrow ? 'start' : 'end').style('font-size', '12px').style('font-weight', 600).text(value(q, group.value) + (narrow ? ` (${group.n})` : ''))
    if (!narrow) k.append('text').attr('class', 'soft').attr('x', -12).attr('y', 14).attr('text-anchor', 'end').text(plural(group.n, 'robot'))
  })
}
function scatter(el, q, e) {
  const f = frame(el, { height: 380, margin: { left: 74 } }), v = e.rows.map((r) => r.d[q.key]), x = d3.scaleLinear(d3.extent(v), [8, f.w - 8]).nice(), y = d3.scaleLinear(d3.extent(e.rows, (r) => r.level), [f.h, 0]).nice()
  xAxis(f, x, { label: `${q.label}${q.unit ? ` (${q.unit})` : ''}` }); yAxis(f, y, { values: WIDE.filter((v) => v >= y.domain()[0] && v <= y.domain()[1]), format: (v) => (v ? LEVELS.get(v) : 'Average') })
  refLine(f, { y: 0, scale: y })
  if (e.fit) { const xs = d3.ticks(...d3.extent(v), 24); f.g.append('path').attr('d', d3.area((t) => x(t), (t) => y(e.fit.band(t)[0]), (t) => y(e.fit.band(t)[1]))(xs)).attr('fill', C.s2).attr('fill-opacity', 0.18); f.g.append('path').attr('d', d3.line((t) => x(t), (t) => y(e.fit.predict(t)))(xs)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2.5) }
  f.g.append('g').selectAll('circle').data(e.rows).join('circle').attr('cx', (r) => x(r.d[q.key])).attr('cy', (r) => y(r.level)).attr('r', 4.5).attr('fill', C.s1).attr('fill-opacity', 0.75).attr('stroke', C.surface)
  nearest(f, e.rows, { x: (r) => x(r.d[q.key]), y: (r) => y(r.level) }, (r) => ({ title: `${r.team} ${r.name}`, rows: [[q.label, fact(q, r.d[q.key])], ['Rating', f1(r.rating)], ['Compared with its event', near(r.level)]] }))
}

const inches = (r, k) => (r.d[k] === undefined ? null : r.d[k])
function versus(el, d, chosen, all) {
  const size = (r) => { const bumpers = M.known(inches(r, 'lengthBumpers')) || M.known(inches(r, 'widthBumpers')); return { w: inches(r, 'widthBumpers') ?? inches(r, 'width'), l: inches(r, 'lengthBumpers') ?? inches(r, 'length'), bumpers } }
  const drawable = chosen.filter((r) => { const s = size(r); return s.w && s.l }), points = d.s.parts.filter((p) => chosen.some((r) => M.known(r.info?.[p.key]))), known = d.s.design.filter((q) => chosen.some((r) => r.d[q.key] !== undefined))
  const differ = (q) => new Set(chosen.map((r) => r.d[q.key]).filter((v) => v !== undefined)).size > 1, facts = all ? known : known.filter(differ)
  const caption = `Seen from above at the same scale${drawable.some((r) => size(r).bumpers) ? '. A thick edge means the size includes bumpers' : /(no|without) bumpers/.test(d.s.design.find((q) => q.key === 'width')?.label) ? ', without bumpers' : '. The form does not say if bumpers are included'}.`
  const unknown = '<span class="quiet">not known</span>'
  el.innerHTML = `${drawable.length > 1 ? '<div class="panel"><div id="outline"></div><p class="quiet">' + caption + '</p></div>' : ''}
    ${rows([{ label: '' }, ...chosen.map((r) => ({ label: `${r.team}<span class="long"> ${escape(r.name)}</span>` }))], [
      [`<strong>${d.rating}</strong>`, ...chosen.map((r) => `<strong>${f1(r.rating)}</strong> <span class="quiet long">at ${escape(d.eventName(r.info?.event ?? r.event))}</span>`)],
      ...[['ratingAuto', 'Auto'], ['ratingTeleop', 'Teleop'], ['ratingEndgame', 'Endgame']].map(([k, name]) => ({ key: k, label: name, unit: 'points' })).concat(all ? points : []).map((p) => { const v = chosen.map((r) => r.info?.[p.key]), top = f1(Math.max(...v.filter(M.known))); return [`${escape(p.label)} <span class="quiet">${p.unit}</span>`, ...v.map((x) => (!M.known(x) ? '–' : f1(x) === top && v.filter((y) => f1(y) === top).length === 1 ? `<strong>${f1(x)}</strong>` : f1(x)))] }),
      ...facts.map((q) => [escape(q.label), ...chosen.map((r) => (r.d[q.key] === undefined ? unknown : escape(fact(q, r.d[q.key]))))]),
    ], `wide duo n${chosen.length}`)}
    <p>${!all && !facts.length ? 'Their pit sheets and scouting name no design difference. ' : ''}<button class="btn" type="button" id="all">${all ? 'Show only the differences' : 'Show everything we know'}</button></p>`
  el.querySelector('#all').onclick = () => { versus(el, d, chosen, !all); el.querySelector('#all').focus({ preventScroll: true }) }
  if (drawable.length > 1) chart(el.querySelector('#outline'), (node) => {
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
