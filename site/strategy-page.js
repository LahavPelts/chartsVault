import { SEASONS } from '../strategy/index.js'
import './common.js'
import { smoothly } from './motion.js'
import { open, state, set, forget, escape } from './strategy/shell.js'
import { team } from './strategy/team.js'
import { design } from './strategy/design.js'
import { scouting } from './strategy/scouting.js'

const VIEWS = { team: ['Team profile', team], design: ['Robot design', design], scouting: ['Scouting check', scouting] }
const $ = (id) => document.getElementById(id), box = $('view')
let turn = 0

async function show() {
  const mine = ++turn, year = SEASONS.includes(+state.year) ? +state.year : SEASONS[SEASONS.length - 1], view = VIEWS[state.view] ? state.view : 'team'
  $('years').innerHTML = [...SEASONS].map((y) => `<button class="btn" type="button" data-year="${y}" aria-pressed="${y === year}">${y}</button>`).join('')
  $('views').innerHTML = Object.entries(VIEWS).map(([k, [name]]) => `<button class="btn" type="button" data-view="${k}" aria-pressed="${k === view}">${name}</button>`).join('')
  document.title = `${VIEWS[view][0]} ${year} · chartsVault`
  forget()
  if (!box.childElementCount || box.dataset.year !== String(year)) box.innerHTML = '<p class="quiet">Loading the season</p>'
  box.setAttribute('aria-busy', 'true')
  try {
    const d = await open(year); if (mine !== turn) return
    box.dataset.year = year
    const draw = VIEWS[view][1]
    smoothly(() => { forget(); return draw(box, d) })
  } catch (e) { if (mine === turn) box.innerHTML = `<p>This season could not be opened: ${escape(e.message)}</p><p class="quiet">If you opened the file directly, start the local server first: <code>npm start</code></p>` }
  finally { if (mine === turn) box.removeAttribute('aria-busy') }
}
// another season has other events and teams, but the same three questions
$('years').addEventListener('click', (e) => { const y = e.target.closest('[data-year]')?.dataset.year; if (!y) return; set({ year: y, event: null, team: null, source: null, rival: null, check: null, fact: null, vs: null }); show(); $('years').querySelector(`[data-year="${y}"]`)?.focus({ preventScroll: true }) })
$('views').addEventListener('click', (e) => { const v = e.target.closest('[data-view]')?.dataset.view; if (!v) return; set({ view: v }); show(); $('views').querySelector(`[data-view="${v}"]`)?.focus({ preventScroll: true }) })
show()
