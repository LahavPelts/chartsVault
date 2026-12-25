import { d3, panel, legend, tip, C } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-39',
  title: 'Which autos can run together?',
  question: 'Two robots of one alliance both have a plan for auto. Do they want the same note or the same starting spot?',
  form: 'Conflict table',
  family: 'prediction',
  data: 'pit_wildstang.csv',
  scope: 'Two Illinois regionals and the Newton division 2024, the 8 autos most teams listed in pit interviews',
  shape: '[{ id, start, notes, teams, clashes: [{ id, notes, sameStart, fits }] }] one row per auto, most teams first',
  read: 'Each auto has a letter. The small picture shows which notes it takes: three dots for the notes near the speaker, five for the centre line, filled if the robot wants them. N1 to N3 are the near notes and C1 to C5 the centre notes, counted from the amp side. Go along a row to find a partner. A tick means both autos can run together. A cross means they want the same note, which is written below it, or start in the same spot. Robots could still bump into each other on the way: the table only checks notes and starts.',
  adapt: 'Put the autos of your own alliance in prepare() instead of the most common ones: only start and notes are needed.',
}

const SHOW = 8
const NOTES = { wa: 'N1', wb: 'N2', wc: 'N3', ca: 'C1', cb: 'C2', cc: 'C3', cd: 'C4', ce: 'C5' }   // N near the speaker, C on the centre line, both from the amp side
const STARTS = { subwoofer_center: 'Speaker, centre', subwoofer_amp_side: 'Speaker, amp side', subwoofer_source_side: 'Speaker, source side', amp_side: 'Amp side', source_side: 'Source side' }

export function prepare({ pit_wildstang }) {
  const plans = pit_wildstang.filter((r) => r.auto_plans && !r.form_untouched).flatMap((r) => r.auto_plans.split(' | ').map((plan) => {
    const [start, steps] = plan.split(': '), notes = Object.keys(NOTES).filter((n) => steps.split(' > ').includes(n))
    return { team: r.team, start, notes, key: [start, ...notes].join(' ') }
  })).filter((p) => STARTS[p.start] && p.notes.length)
  const autos = d3.sort([...groupBy(plans, 'key').values()].map((g) => ({ start: g[0].start, notes: g[0].notes, teams: new Set(g.map((p) => p.team)).size })), (d) => -d.teams).slice(0, SHOW).map((d, i) => ({ id: 'ABCDEFGHIJKL'[i], ...d }))
  return autos.map((a) => ({
    id: a.id, start: STARTS[a.start], notes: a.notes.map((n) => NOTES[n]), teams: a.teams,
    clashes: autos.map((b) => { const both = a.notes.filter((n) => b.notes.includes(n)).map((n) => NOTES[n]), sameStart = a.start === b.start; return { id: b.id, notes: both, sameStart, fits: !both.length && !sameStart } }),
  }))
}

/** The eight notes as they lie on the field: near ones on the left, centre line on the right. */
function picture(cell, wants) {
  const s = cell.append('svg').attr('width', 30).attr('height', 34).attr('viewBox', '0 0 30 34').style('flex', 'none').style('display', 'inline-block')
  s.selectAll('circle').data((d) => Object.values(NOTES).map((note) => ({ note, on: wants(d).includes(note) }))).join('circle')
    .attr('cx', (n) => (n.note[0] === 'N' ? 6 : 24)).attr('cy', (n) => 5 + (n.note[1] - 1) * 6).attr('r', 2.4).attr('fill', (n) => (n.on ? C.s2 : C.surface)).attr('stroke', (n) => (n.on ? C.s2 : C.muted)).attr('stroke-width', 1.2)
}
function mark(cell) {
  const s = cell.append('svg').attr('width', 18).attr('height', 18).attr('viewBox', '-9 -9 18 18').style('display', 'inline-block').style('vertical-align', 'middle')
  s.filter((d) => d.fits).append('circle').attr('r', 8.5).attr('fill', C.good)
  s.append('path').attr('d', (d) => (d.fits ? 'M-4,0.3L-1.2,3.2L4.2,-3.2' : 'M-4.5,-4.5L4.5,4.5M4.5,-4.5L-4.5,4.5')).attr('fill', 'none').attr('stroke', (d) => (d.fits ? C.surface : C.bad)).attr('stroke-width', 2.2)
}

export function draw(el, rows) {
  const root = panel(el), small = el.clientWidth < 600, head = root.append('div').attr('class', 'vc-head')
  legend({ head }, [{ label: 'Note this auto takes', color: C.s2, shape: 'dot' }])
  const key = head.append('div').attr('class', 'vc-legend').selectAll('span').data([{ fits: true, text: 'Can run together' }, { fits: false, text: 'Clash' }]).join('span')
  mark(key)
  key.append('em').style('font-style', 'normal').text((d) => d.text)

  const table = root.append('table').style('table-layout', 'fixed'), pad = small ? '3px 0' : '4px 3px'
  const top = table.append('thead').append('tr')
  top.append('th').style('width', small ? '96px' : '218px').style('padding', pad).text(small ? 'Auto' : 'Auto and number of teams')
  top.selectAll('.id').data(rows).join('th').attr('class', 'id').style('text-align', 'center').style('padding', pad).style('color', 'var(--ink)').style('font-size', '13px').text((d) => d.id)

  const line = table.append('tbody').selectAll('tr').data(rows).join('tr')
  const name = line.append('td').style('padding', pad), box = name.append('div').style('display', 'flex').style('align-items', 'center').style('gap', small ? '4px' : '9px')
  box.append('strong').style('font-size', '15px').style('width', '13px').text((d) => d.id)
  picture(box, (d) => d.notes)
  const words = box.append('div').style('line-height', 1.25)
  words.append('div').style('font-size', small ? '10px' : '12px').text((d) => (small ? d.notes.join(' ') : d.start))
  if (!small) words.append('div').style('color', 'var(--ink-2)').text((d) => `${d.notes.join(', ')} · ${d.teams} teams`)
  tip(name, (d) => ({ title: `Auto ${d.id}`, rows: [['Starts', d.start], ['Takes', d.notes.join(', ')], ['Teams that listed it', d.teams]] }))

  const cell = line.selectAll('.pair').data((d) => d.clashes.map((c) => ({ ...c, row: d.id }))).join('td').attr('class', 'pair').style('text-align', 'center').style('padding', pad).style('background', (d) => (d.id === d.row ? 'var(--faint)' : null))
  const pair = cell.filter((d) => d.id !== d.row)
  mark(pair)
  const why = (d) => (d.fits ? '' : d.notes.length ? d.notes.join(' ') : 'start')
  if (!small) pair.append('div').style('font-size', '10px').style('line-height', '13px').style('height', '13px').style('color', 'var(--ink-2)').text(why)
  tip(pair, (d) => ({ title: `Auto ${d.row} with auto ${d.id}`, rows: d.fits ? [['Result', 'can run together']] : [['Result', 'clash'], ...(d.notes.length ? [['Both want', d.notes.join(', ')]] : []), ...(d.sameStart ? [['Also', 'same starting spot']] : [])] }))
}

export function takeaway(rows) {
  const pairs = d3.cross(rows, rows, (a, b) => ({ a, b, fits: a.clashes.find((c) => c.id === b.id).fits })).filter((p) => p.a.id < p.b.id), good = pairs.filter((p) => p.fits).length
  const count = (d) => d.clashes.filter((c) => c.fits).length, most = d3.max(rows, count), easy = rows.filter((d) => count(d) === most).map((d) => d.id), first = rows[0], partners = first.clashes.filter((c) => c.fits).map((c) => c.id)
  const listed = new Intl.ListFormat('en-GB')
  return `${good} of ${pairs.length} pairs can run together. Auto ${first.id}, listed by ${first.teams} teams, takes ${listed.format(first.notes)}. It fits only with ${partners.length ? listed.format(partners) : 'no other auto here'}. ${easy.length > 1 ? `Autos ${listed.format(easy)} are the easiest partners: each` : `Auto ${easy[0]} is the easiest partner: it`} fits with ${most} of the other ${rows.length - 1}.`
}
