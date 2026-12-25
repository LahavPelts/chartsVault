// Cuts single recipes out of recipes.js and recipes.py, together with the helpers and imports they need.
// Used by the website (site/data-page.js) and by the page for GitHub (tools/guide.mjs).
export function sources(js, py) {
  const files = { js, py }
  const rule = {
    js: (name) => new RegExp(`^(?:export function|function|const) ${name}\\b[\\s\\S]*?\\n(?=\\n|$(?![\\s\\S]))`, 'm'),
    py: (name) => new RegExp(`^(?:def ${name}\\(|${name} = )[\\s\\S]*?(?=\\n\\n\\n|\\n\\ndef |$(?![\\s\\S]))`, 'm'),
  }
  const names = {
    js: [...js.matchAll(/^(?:export function|const) (\w+)/gm)].map((m) => m[1]),
    py: [...py.matchAll(/^def (\w+)|^([A-Z]+) = /gm)].map((m) => m[1] ?? m[2]).filter((n) => n !== 'SEASONS' && n !== 'load'),
  }
  const uses = (code, name) => new RegExp(`(?<![\\w']|[^.]\\.)${name}\\b(?!\\s*=[^=])`).test(code)

  /** The text of one function. */
  const cut = (lang, name) => files[lang].match(rule[lang](name))?.[0].trimEnd()
  /** Names of the other functions in the file that it needs, and those that they need. */
  const helpers = (lang, name, found = []) => {
    const body = cut(lang, name).replace(/^.*\n/, '')
    for (const n of names[lang]) if (n !== name && !found.includes(n) && uses(body, n)) { found.push(n); helpers(lang, n, found) }
    return found.filter((n) => n !== name)
  }
  /** One function with everything it needs, ready to paste into a new file. */
  const whole = (lang, name) => {
    const code = [...helpers(lang, name).reverse(), name].map((n) => cut(lang, n)).join(lang === 'js' ? '\n\n' : '\n\n\n')
    if (lang === 'py') return `import numpy as np\nimport pandas as pd\n\n\n${code}\n`
    const lines = [...js.matchAll(/^import \{ (.+) \} from '(.+)'/gm)].map(([, list, from]) => {
      const used = list.split(', ').filter((n) => uses(code, n))
      return used.length ? `import { ${used.join(', ')} } from '${from}'` : null
    }).filter(Boolean)
    return `${lines.join('\n')}\n\n${code}\n`
  }
  return { cut, helpers, whole }
}
