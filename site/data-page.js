import { CHAPTERS, RECIPES } from '../guide/index.js'
import * as recipes from '../guide/recipes.js'
import { sources } from '../guide/source.js'
import { parseCsv } from '../lib/data.js'
import { familyName } from '../lib/families.js'
import { escape, tableOf, highlight, copy } from './common.js'

const $ = (id) => document.getElementById(id), SHOWN = 10
const [js, py] = await Promise.all(['guide/recipes.js', 'guide/recipes.py'].map((p) => fetch(p).then((r) => r.text())))
const url = (f) => (f.endsWith('.json') ? f : `seasons/${f.replace('/', '/data/')}.csv`)

const { cut, helpers, whole } = sources(js, py)

// ── the page
$('count').textContent = RECIPES.length
$('index').innerHTML = CHAPTERS.map((c) => `<div><h2><a href="#${c.id}">${c.name}</a></h2><ol>${RECIPES.filter((r) => r.chapter === c.id).map((r) => `<li><a href="#${r.id}">${escape(r.title)}</a></li>`).join('')}</ol></div>`).join('')
$('jump').innerHTML = CHAPTERS.map((c) => `<optgroup label="${c.name}">${RECIPES.filter((r) => r.chapter === c.id).map((r) => `<option value="${r.id}">${escape(r.title)}</option>`).join('')}</optgroup>`).join('')
$('jump').addEventListener('change', (e) => { location.hash = e.target.value })
$('recipes').innerHTML = CHAPTERS.map((c) => `<div class="chapter" id="${c.id}"><h2>${c.name}</h2><p>${c.lead}</p></div>${RECIPES.filter((r) => r.chapter === c.id).map((r) => `
  <section class="recipe" id="${r.id}">
    <h3>${escape(r.title)}</h3>
    <p>${escape(r.why)}</p>
    ${r.trap ? `<p><strong>Watch out.</strong> ${escape(r.trap)}</p>` : ''}
    <div class="two">
      <div><div class="line"><div class="tabs" role="group" aria-label="Language"><button class="btn" type="button" data-lang="js">JavaScript</button><button class="btn" type="button" data-lang="py">Python</button></div><button class="btn copy" type="button">Copy</button></div>
        <div class="code"><pre tabindex="0"><code></code></pre></div><details hidden><summary></summary><div class="code"><pre tabindex="0"><code></code></pre></div></details></div>
      <div><div class="line"><b>Result</b></div><div class="result"><p class="quiet">Calculating</p></div>
        <p class="quiet">Reads ${Object.values(r.files).map((f) => `<a href="${url(f)}">${f.split('/').join(' ')}</a>`).join(', ')}.${r.family ? ` To draw it, see <a href="index.html?family=${r.family}">${familyName(r.family)}</a>.` : ''}</p></div>
    </div>
  </section>`).join('')}`).join('')

let lang = localStorage.getItem('lang') === 'py' ? 'py' : 'js'
function code() {
  for (const r of RECIPES) {
    const box = $(r.id), name = lang === 'js' ? r.id : r.py, extra = helpers(lang, name), [main, more] = box.querySelectorAll('pre code')
    main.innerHTML = highlight(cut(lang, name))
    box.querySelector('details').hidden = !extra.length
    box.querySelector('summary').textContent = `It uses ${extra.map((n) => (/^[A-Z]+$/.test(n) ? n : `${n}()`)).join(', ')}`
    more.innerHTML = highlight(extra.map((n) => cut(lang, n)).join('\n\n'))
    for (const b of box.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang)
  }
}
code()

$('recipes').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return
  const box = b.closest('.recipe'), r = RECIPES.find((q) => q.id === box.id)
  if (b.dataset.lang) {
    const top = box.getBoundingClientRect().top
    lang = b.dataset.lang; localStorage.setItem('lang', lang); code()
    scrollBy(0, box.getBoundingClientRect().top - top) // stay at the same recipe
  } else {
    const name = lang === 'js' ? r.id : r.py
    copy(b, whole(lang, name))
  }
})

// ── run a recipe when it comes near the screen
const files = new Map()
const load = (f) => { if (!files.has(f)) files.set(f, fetch(url(f)).then((r) => (f.endsWith('.json') ? r.json() : r.text().then(parseCsv)))); return files.get(f) }
async function run(r) {
  const out = $(r.id).querySelector('.result')
  try {
    const input = Object.fromEntries(await Promise.all(Object.entries(r.files).map(async ([k, f]) => [k, await load(f)])))
    const rows = recipes[r.id](input)
    if (typeof rows === 'string') { out.innerHTML = `<div class="scroll" tabindex="0"><pre class="text">${escape(rows)}</pre></div>`; return }
    out.innerHTML = `<div class="scroll" tabindex="0">${tableOf(rows, SHOWN)}</div>${rows.length > SHOWN ? `<p class="quiet">The first ${SHOWN} of ${rows.length.toLocaleString('en')} rows.</p>` : ''}`
  } catch (e) { out.innerHTML = `<p>This recipe could not run: ${escape(e.message)}</p>` }
}
const near = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { near.unobserve(e.target); run(RECIPES.find((r) => r.id === e.target.id)) } }, { rootMargin: '900px' })
const links = new Map([...$('index').querySelectorAll('li a')].map((a) => [a.hash.slice(1), a]))
const here = new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { for (const a of links.values()) a.removeAttribute('aria-current'); const a = links.get(e.target.id); a.setAttribute('aria-current', 'true'); $('index').scrollTop = a.offsetTop - $('index').clientHeight / 2 }
}, { rootMargin: '-80px 0px -75% 0px' })
for (const s of document.querySelectorAll('.recipe')) { near.observe(s); here.observe(s) }
if (location.hash) document.querySelector(location.hash)?.scrollIntoView()
