import { SEASONS } from '../strategy/index.js'
import './common.js'
import { smoothly } from './motion.js'
import { open, state, set, reread, forget, escape } from './strategy/shell.js'
import { team } from './strategy/team.js'
import { design } from './strategy/design.js'
import { scouting } from './strategy/scouting.js'

const VIEWS = { team: ['How good is a team?', 'Strengths, weak points, every match', team], design: ['What makes a robot good?', 'The best robots and what they share', design], scouting: ['Can we trust our scouting?', 'Five checks, one after the other', scouting] }
const $ = (id) => document.getElementById(id), box = $('view')
let turn = 0

async function show() {
  const mine = ++turn, year = SEASONS.includes(+state.year) ? +state.year : SEASONS[SEASONS.length - 1], view = VIEWS[state.view] ? state.view : 'team'
  $('views').innerHTML = Object.entries(VIEWS).map(([k, [name, text]]) => `<button type="button" data-view="${k}" aria-pressed="${k === view}"><strong>${name}</strong><span>${text}</span></button>`).join('')
  document.title = `${VIEWS[view][0]} ${year} · chartsVault`
  if (!box.childElementCount || box.dataset.year !== String(year)) box.innerHTML = '<p class="quiet">Loading the season</p>'
  box.setAttribute('aria-busy', 'true')
  try {
    const d = await open(year); if (mine !== turn) return
    d.years = SEASONS; box.dataset.year = year
    smoothly(() => { forget(); return VIEWS[view][2](box, d) })
  } catch (e) { if (mine === turn) box.innerHTML = `<p>This season could not be opened: ${escape(e.message)}</p><p class="quiet">If you opened the file directly, start the local server first: <code>npm start</code></p>` }
  finally { if (mine === turn) box.removeAttribute('aria-busy') }
}
$('views').addEventListener('click', (e) => { const v = e.target.closest('[data-view]')?.dataset.view; if (!v) return; set({ view: v, part: null }, { page: true }); show(); $('views').querySelector(`[data-view="${v}"]`)?.focus({ preventScroll: true }) })
// another season has other events and teams, but the same three questions
$('choices').addEventListener('change', (e) => { if (e.target.id !== 'year') return; set({ year: e.target.value, event: null, from: null, source: null, rival: null, check: null, fact: null, vs: null }); show() })
addEventListener('popstate', () => { reread(); show() })
show()
