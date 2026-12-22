const test = require('node:test')
const assert = require('node:assert/strict')
const RULES = require('../rules.js')
const Game = require('../game.js')
const Forces = require('../forces.js')
const Lab = require('./runner.js')
const LabArsenal = require('./arsenal.js')

function compare(scenario, pad) {
  const trial = LabArsenal.create(scenario, pad)
  assert.equal(trial.advance(), true)
  return trial
}

const label = r => r.side + ' ' + (r.path.join('>') || r.name)

// Prices read upward from each unit to Infantry.
function shop() {
  const units = Object.entries(Forces.units)
  const lineage = id => {
    const parent = units.find(([, u]) => u.next.includes(id))
    return [...(parent ? lineage(parent[0]) : []), Forces.units[id]]
  }
  return new Map([
    ...Object.values(RULES.towers).flatMap(t => [1, 2, 3].map(level => [`classic ${t.name} Lv${level}`, t.cost * level])),
    ...units.map(([id]) => ['experimental ' + lineage(id).map(u => u.name).join('>'), lineage(id).reduce((sum, u) => sum + u.cost, 0)])
  ])
}

test('the comparison fields every tower and unit under the cap once, at its full price', () => {
  const prices = shop()
  assert.equal(prices.size, 12 + Object.keys(Forces.units).length)
  for (const budget of [0, 100, 230, 5000]) {
    const { rows, over, total } = compare({ ...Lab.scenario(1), budget }, 2)
    const fits = [...prices].filter(([, cost]) => cost <= budget)
    assert.equal(total, fits.length)
    assert.deepEqual(new Map(rows.map(r => [label(r), r.spent])), new Map(fits))
    assert.equal(rows.length, fits.length)
    assert.equal(over.length, prices.size - fits.length)
    assert.equal(over[0]?.spent, [...prices.values()].filter(cost => cost > budget).sort((a, b) => a - b)[0])
  }
})

test('Classic results match the same tower run in the Lab', () => {
  const groups = [{ type: 'green', count: 3, gap: 1.5 }, { type: 'yellow', count: 9, gap: 0.4 }]
  for (const [scenario, pad] of [[Lab.preset(), 2], [{ ...Lab.scenario(14), groups, budget: 300 }, 7]]) {
    const rows = compare(scenario, pad).rows.filter(r => r.side === 'classic')
    assert.ok(rows.some(r => r.firstLeak !== null))
    for (const row of rows) {
      const [type] = Object.entries(RULES.towers).find(([, t]) => row.name.startsWith(t.name))
      const { shields, spent, kills, frames, perfect, firstLeak, breach } =
        Lab.run({ ...scenario, hero: false, actions: [], towers: [{ pad, type, level: Number(row.name.at(-1)) }] })
      const { side, name, path, ...result } = row
      assert.deepEqual(result, { shields, spent, kills, frames, perfect, firstLeak, leaker: breach && breach.type }, name)
    }
  }
})

test('each unit fights the edited wave with its own Forces stats', () => {
  const scenario = { ...Lab.scenario(5), budget: 5000, groups: [{ type: 'bulwark', count: 2, gap: 2 }, { type: 'blue', count: 5, gap: 0.7 }] }
  const rows = compare(scenario, 5).rows.filter(r => r.side === 'experimental')
  const engine = Game.withRules({ ...RULES, waves: Array(5).fill(scenario.groups), unitStats: Forces.stats })
  for (const { type, level, name, unit } of Object.entries(Forces.units).map(([unit, u]) => ({ ...u, unit }))) {
    const game = engine.newGame('vega')
    game.wave = 4
    game.towers[5] = { unit, type, level, cooldown: 0 }
    engine.start(game)
    while (game.phase === 'running') engine.tick(game, 1 / 60)
    const row = rows.find(r => r.name === name)
    assert.deepEqual([row.shields, row.kills], [game.lives, game.pops], name)
  }
  assert.ok(new Set(rows.map(r => r.shields)).size > 2)
})

test('your towers, soldier and orders stay out of the comparison and are left alone', () => {
  const mine = Lab.preset()
  mine.actions.push({ frame: 0, kind: 'move', x: 402, y: 300 })
  mine.towers.push({ pad: 7, type: 'storm', level: 3 })
  const before = structuredClone(mine)
  assert.deepEqual(compare(mine, 2).rows, compare({ ...mine, hero: false, actions: [], towers: [] }, 2).rows)
  assert.deepEqual(mine, before)
})

test('short slices reach the same results as one long run', () => {
  const sliced = LabArsenal.create(Lab.preset(), 2)
  let slices = 1
  while (!sliced.advance(0)) slices++
  assert.ok(slices > sliced.total * 5)
  assert.deepEqual(sliced.rows, compare(Lab.preset(), 2).rows)
})

test('the opening drill and the armor example separate good picks from bad ones on both sides', () => {
  for (const scenario of [Lab.preset(), LabArsenal.example()]) {
    const { rows } = compare(scenario, 2)
    const { classic, experimental } = LabArsenal.verdict(rows)
    for (const best of [classic, experimental]) {
      assert.ok(best.shields > 0)
      assert.ok(rows.some(r => r.side === best.side && r.shields < best.shields))
    }
  }
})

test('a verdict names the side that keeps more shields, then the cheaper one', () => {
  const row = (side, name, shields, spent, extra) => (
    { side, name, path: [], shields, spent, perfect: shields === 20, kills: 30, frames: 1000, firstLeak: shields === 20 ? null : 500, ...extra })
  const ask = (...rows) => LabArsenal.verdict(rows)

  const shields = ask(row('classic', 'Tesla Lv3', 18, 345), row('experimental', 'Gunner', 13, 95), row('experimental', 'Tesla', 20, 245))
  assert.equal(shields.winner, 'experimental')
  assert.deepEqual(shields.ranked.map(r => r.name), ['Tesla', 'Tesla Lv3', 'Gunner'])
  assert.equal(shields.text, "Experimental's Tesla does better. It keeps 20/20 shields. Classic's Tesla Lv3 keeps 18.")

  const price = ask(row('experimental', 'Gunner', 20, 95), row('classic', 'Pulse Lv1', 20, 60))
  assert.equal(price.winner, 'classic')
  assert.equal(price.text, "Both sides keep 20/20 shields. Classic's Pulse Lv1 costs 35 credits less than Experimental's Gunner.")

  const later = ask(row('classic', 'Pulse Lv1', 16, 60, { firstLeak: 400 }), row('experimental', 'Gunner', 16, 60, { kills: 28 }))
  assert.equal(later.winner, null)
  assert.match(later.text, /cost the same/)

  const fallen = ask(row('classic', 'Pulse Lv1', 0, 60, { kills: 4 }), row('experimental', 'Gunner', 0, 95, { kills: 9 }))
  assert.equal(fallen.winner, 'experimental')
  assert.match(fallen.text, /Nothing holds this wave alone.*Gunner gets closest with 9 ships down.*downs 4/)
  assert.equal(ask(row('classic', 'Pulse Lv1', 0, 60), row('experimental', 'Gunner', 0, 95)).winner, null)

  assert.match(ask(row('experimental', 'Infantry', 4, 40)).text, /Only Experimental fits/)
  assert.match(ask().text, /Nothing fits/)
})

test('a bad site or setup is refused with a reason', () => {
  for (const pad of [-1, 10, 1.5, '2', undefined]) assert.throws(() => LabArsenal.create(Lab.preset(), pad), /site from 1 to 10/)
  assert.throws(() => LabArsenal.create({ ...Lab.preset(), groups: [] }, 2), /groups/)
})
