// Runs every recipe on its real files and prints the answers as JSON. Used by test_recipes.py.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseCsv } from '../lib/data.js'
import * as recipes from './recipes.js'
import { RECIPES } from './index.js'

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8'), cache = new Map()
export function load(name) {
  if (!cache.has(name)) cache.set(name, name.endsWith('.json') ? JSON.parse(read(`../${name}`)) : parseCsv(read(`../seasons/${name.replace('/', '/data/')}.csv`)))
  return cache.get(name)
}
export const answer = (r) => recipes[r.id](Object.fromEntries(Object.entries(r.files).map(([k, f]) => [k, load(f)])))

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify(RECIPES.map((r) => ({ id: r.id, py: r.py, files: r.files, approx: r.approx ?? 0, answer: answer(r) }))))
}
