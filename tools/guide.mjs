// Writes guide/README.md: the data guide for people reading on GitHub, with real results.
//   npm run guide
import fs from 'node:fs'
import { RECIPES, CHAPTERS } from '../guide/index.js'
import { sources } from '../guide/source.js'
import { answer } from '../guide/run.mjs'

const read = (p) => fs.readFileSync(new URL(`../guide/${p}`, import.meta.url), 'utf8')
const { cut, helpers } = sources(read('recipes.js'), read('recipes.py'))
const cell = (v) => (v === null ? '' : typeof v === 'number' && !Number.isInteger(v) ? String(+v.toFixed(3)) : String(v))
const table = (rows, limit = 5) => {
  const cols = Object.keys(rows[0])
  return `| ${cols.join(' | ')} |\n|${cols.map((c) => (rows.every((r) => r[c] === null || typeof r[c] === 'number') ? '---:' : '---')).join('|')}|\n${rows.slice(0, limit).map((r) => `| ${cols.map((c) => cell(r[c])).join(' | ')} |`).join('\n')}${rows.length > limit ? `\n\nThe first ${limit} of ${rows.length.toLocaleString('en')} rows.` : ''}`
}
const anchor = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replaceAll(' ', '-')
const file = (f) => { const p = f.endsWith('.json') ? f : `seasons/${f.replace('/', '/data/')}.csv`; return `[${p.split('/').pop()}](../${p})` }

const recipe = (r) => {
  const rows = answer(r), more = helpers('js', r.id)
  return `### ${r.title}

${r.why}
${r.trap ? `\n**Watch out.** ${r.trap}\n` : ''}
\`\`\`js
${cut('js', r.id)}
\`\`\`
${more.length ? `\nIt uses ${more.map((n) => `\`${n}()\``).join(' and ')} from [recipes.js](recipes.js).\n` : ''}
<details><summary>The same in Python</summary>

\`\`\`python
${[...helpers('py', r.py).reverse(), r.py].map((n) => cut('py', n)).join('\n\n\n')}
\`\`\`

</details>

Result, from ${[...new Set(Object.values(r.files))].map((f) => `${f.slice(0, 4).match(/^\d{4}$/) ? f.slice(0, 4) + ' ' : ''}${file(f)}`).join(', ')}:

${typeof rows === 'string' ? '```\n' + rows.trimEnd() + '\n```' : table(rows)}
`
}
fs.writeFileSync(new URL('../guide/README.md', import.meta.url), `# Work with data

A chart is only as good as the table behind it. These ${RECIPES.length} short recipes take real scouting files from a mess to a table you can draw. Each one is a small function, in JavaScript and in Python, and both give the same answer.

- All functions: [recipes.js](recipes.js) and [recipes.py](recipes.py)
- On the website, "Work with data" runs every recipe live in your browser
- To run the Python ones: \`pip install pandas numpy\`, then \`python -c "import sys; sys.path.insert(0, 'guide'); import recipes as r; print(r.pick_list(r.load('2024/scouting_wildstang')))"\` from the main folder

${CHAPTERS.map((c) => `**${c.name}**: ${RECIPES.filter((r) => r.chapter === c.id).map((r) => `[${r.title}](#${anchor(r.title)})`).join(', ')}`).join('\n\n')}

${CHAPTERS.map((c) => `## ${c.name}\n\n${c.lead}\n\n${RECIPES.filter((r) => r.chapter === c.id).map(recipe).join('\n')}`).join('\n')}`)
console.log('guide/README.md written')
