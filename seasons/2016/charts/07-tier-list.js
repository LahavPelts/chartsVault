import { d3, panel, seq, inkOn, tip, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { kmeans } from '../../../lib/stats.js'

export const meta = {
  id: '2016-07',
  title: 'Which robots belong in the same tier?',
  question: 'Which robots are about equally strong, and where is there a big step?',
  form: 'Tier list',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Hopper division 2016, all 75 robots',
  shape: '[{ tier, team, name, value, place }] one row per robot, best first',
  read: 'Robots in one tier are about equally strong, so do not argue about their order. The computer cuts the list so that robots inside a tier are as alike as possible, so the tiers have different sizes. The rating is EPA, the points a robot adds in one match. The two lowest tiers are shown as small grey squares, one for each robot.',
  adapt: 'Any one number per robot works, for example your own pick score. Change TIERS for more or fewer groups and NAMED for how many tiers show team numbers.',
}

const EVENT = '2016hop'
const TIERS = ['S', 'A', 'B', 'C', 'D']
const NAMED = 3

export function prepare({ teams }) {
  const here = sortBy(teams.filter((t) => t.event === EVENT), 'epa', 'desc')
  const { labels } = kmeans(here.map((t) => [t.epa]), TIERS.length)   // each robot joins the group whose average is closest
  const order = [...new Set(labels)]
  return here.map((t, i) => {
    const level = order.indexOf(labels[i]), named = level < NAMED
    return { tier: TIERS[level], team: named ? t.team : 'not named', name: named ? t.name : '', value: t.epa, place: i + 1 }
  })
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500, ramp = seq([0, 1]), shade = (d, i) => ramp(1 - 0.22 * i)
  const row = panel(el).style('display', 'grid').style('gap', '6px').selectAll('div').data([...groupBy(rows, 'tier')]).join('div')
    .style('display', 'grid').style('grid-template-columns', `${wide ? 104 : 72}px 1fr`).style('gap', '10px').style('background', 'var(--faint)').style('border-radius', '4px')

  const head = row.append('div').style('padding', '9px 10px').style('border-radius', '4px 0 0 4px').style('background', shade).style('color', (d, i) => inkOn(shade(d, i)))
  head.append('div').style('font-size', '22px').style('font-weight', 700).style('line-height', 1.1).text(([tier]) => tier)
  head.append('div').text(([, g]) => (wide ? `${fmt.int(g.at(-1).value)} to ${fmt.int(g[0].value)} points` : `${fmt.int(g.at(-1).value)} to ${fmt.int(g[0].value)}`))

  const list = row.append('div').style('display', 'flex').style('align-items', 'center').style('flex-wrap', 'wrap').style('gap', '5px')
    .style('align-content', 'center').style('padding', '9px 8px 9px 0')
  const chips = list.selectAll('span').data(([, g]) => g).join('span').attr('class', 'mark')
    .style('box-sizing', 'border-box').style('height', (d) => (d.name ? '24px' : '14px')).style('line-height', '22px').style('text-align', 'center').style('border-radius', '4px')
    .style('border', (d) => (d.name ? '1px solid var(--axis)' : 'none')).style('background', (d) => (d.name ? 'var(--surface)' : 'var(--muted)'))
    .style('font-weight', 600).style('font-variant-numeric', 'tabular-nums').style('width', (d) => (d.name ? '46px' : '14px')).text((d) => (d.name ? d.team : ''))
  list.filter(([, g]) => !g[0].name).append('div').style('margin-left', '6px').style('color', 'var(--ink-2)').text(([, g]) => `${g.length} robots`)
  tip(chips, (d) => ({
    title: d.name ? `${d.team} ${d.name}` : `A robot in tier ${d.tier}`,
    rows: [['Points per match', fmt.one(d.value)], ['Place', `${d.place} of ${rows.length}`]],
  }))
}

export function takeaway(rows) {
  const tiers = [...groupBy(rows, 'tier').values()], [first, second] = tiers, gap = first.at(-1).value - second[0].value
  const size = first.length === 1 ? 'Only 1 robot is' : `Only ${first.length} of ${rows.length} robots are`
  return `${size} in the top tier, and there is a gap of ${fmt.one(gap)} points before the next one. The ${second.length} robots in tier ${second[0].tier} are only ${fmt.one(second[0].value - second.at(-1).value)} points apart, so choose between them by fit, not by rating.`
}
