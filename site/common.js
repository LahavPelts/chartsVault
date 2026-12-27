// Things every page of the gallery needs.
import { smoothly } from './motion.js'
const root = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)')
export const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches)

const button = document.querySelector('.theme')
const paint = () => {
  button.textContent = isDark() ? 'Light mode' : 'Dark mode'
  for (const img of document.querySelectorAll('img[data-id]')) img.src = thumb(img.dataset.id)
}
button.addEventListener('click', () => smoothly(() => { root.dataset.theme = isDark() ? 'light' : 'dark'; localStorage.setItem('theme', root.dataset.theme); paint() }, { from: button, name: 'turning' }))
dark.addEventListener('change', paint)

export const thumb = (id) => `thumbs/${id}${isDark() ? '-dark' : ''}.webp`
export const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export const catalog = async () => { const r = await fetch('catalog.json'); if (!r.ok) throw new Error('catalog.json is missing. Run: npm run catalog'); return r.json() }

/** One card in the gallery. */
export const part = (c, lazy = true) => `<a class="part" href="chart.html?id=${c.id}">
  <img data-id="${c.id}" src="${thumb(c.id)}" alt="" width="480" height="300"${lazy ? ' loading="lazy"' : ''} decoding="async">
  <strong>${escape(c.title)}</strong>
  <small><span>${escape(c.form)}</span><span>${c.id}</span></small>
</a>`

/** Rows of any shape as an HTML table. Lists and objects inside a cell are written out short. */
export function tableOf(rows, limit = 200) {
  const cols = [...new Set(rows.slice(0, 50).flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : ['value'])))]
  const num = (v) => typeof v === 'number'
  const cell = (v, deep = 0) => {
    if (v === null || v === undefined) return ''
    if (num(v)) return Number.isInteger(v) ? String(v) : String(+v.toFixed(3))
    if (v instanceof Map) return `${v.size} entries`
    if (Array.isArray(v)) return v.length > 6 || deep ? `${v.length} values` : v.map((x) => cell(x, 1)).join(', ')
    if (typeof v === 'object') { const e = Object.entries(v); return e.length > 6 || deep ? `${e.length} fields` : e.map(([k, x]) => `${k}: ${cell(x, 1)}`).join(', ') }
    return String(v)
  }
  const right = new Set(cols.filter((c) => rows.slice(0, 20).every((r) => r?.[c] == null || num(r[c]))))
  const value = (r, c) => (r && typeof r === 'object' ? r[c] : r)
  return `<table><thead><tr>${cols.map((c) => `<th${right.has(c) ? ' class="n"' : ''}>${escape(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, limit).map((r) => `<tr>${cols.map((c) => `<td${right.has(c) ? ' class="n"' : ''}>${escape(cell(value(r, c)))}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

/** Just enough colour to read code comfortably. */
export function highlight(code) {
  return code.split(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*(?=\n|$)|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)/g).map((s, i) => {
    if (i % 2) return `<span class="${/^(\/\/|\/\*|#)/.test(s) ? 'c' : 's'}">${escape(s)}</span>`
    return escape(s).replace(/\b(import|from|export|const|let|function|return|if|else|for|of|in|new|def|as|lambda|and|or|not|while|with)\b/g, '<span class="k">$1</span>')
  }).join('')
}
export async function copy(button, text) {
  const before = button.textContent
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied' } catch { button.textContent = 'Select the code and press Ctrl+C' }
  setTimeout(() => { button.textContent = before }, 1800)
}
paint()
