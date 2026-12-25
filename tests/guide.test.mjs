import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { RECIPES, CHAPTERS } from '../guide/index.js'
import { answer } from '../guide/run.mjs'
import * as recipes from '../guide/recipes.js'
import { FAMILIES } from '../lib/families.js'

const py = fs.readFileSync(new URL('../guide/recipes.py', import.meta.url), 'utf8')
const by = Object.fromEntries(RECIPES.map((r) => [r.id, r]))

test('every recipe is listed once, in a known chapter, in both languages', () => {
  assert.deepEqual(RECIPES.map((r) => r.id).sort(), Object.keys(recipes).sort())
  for (const r of RECIPES) {
    assert.ok(py.includes(`\ndef ${r.py}(`), `${r.py} is missing in recipes.py`)
    assert.ok(CHAPTERS.some((c) => c.id === r.chapter), r.id)
    assert.ok(!r.family || FAMILIES.some((f) => f.id === r.family), r.id)
  }
})
test('every recipe gives an answer without broken numbers', () => {
  for (const r of RECIPES) {
    const rows = answer(r)
    assert.ok(rows.length > 0, `${r.id} is empty`)
    if (Array.isArray(rows)) for (const row of rows) for (const [k, v] of Object.entries(row)) assert.ok(v !== undefined && !Number.isNaN(v), `${r.id}: ${k} is ${v}`)
  }
})
test('the rebuilt ranking is the official one', () => {
  const official = answer({ id: 'pickAndSort', files: { teams: '2025/teams' } }), mine = answer(by.rankingTable)
  assert.equal(mine[0].team, official[0].team)
  assert.equal(mine[0].points, 51)
  assert.ok(mine.every((r) => r.matches === 10))
})
