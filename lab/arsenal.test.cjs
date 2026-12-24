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

test('the comparison fields affordable towers and units at full cumulative price and refuses bad sites', () => {
  for (const budget of [100, 5000]) {
    const { rows, over, total } = compare({ ...Lab.scenario(1), budget }, 2)
    assert.equal(rows.length, total)
    assert.equal(total + over.length, 12 + Object.keys(Forces.units).length)
    assert.ok(rows.every(r => r.spent <= budget) && over.every(r => r.spent > budget))
  }
  assert.throws(() => LabArsenal.create(Lab.preset(), 10), /site from 1 to 10/)
  assert.throws(() => LabArsenal.create({ ...Lab.preset(), groups: [] }, 2), /groups/)
})

test('each unit and tower fights the edited wave cleanly while ignoring existing setup on the input', () => {
  const scenario = { ...Lab.preset(), wave: 5, budget: 5000, groups: [{ type: 'bulwark', count: 2, gap: 2 }, { type: 'blue', count: 5, gap: 0.7 }], actions: [{ frame: 0, kind: 'move', x: 252, y: 350 }] }
  const snapshot = structuredClone(scenario)
  const all = compare(scenario, 5).rows
  assert.deepEqual(scenario, snapshot)
  const rows = all.filter(r => r.side === 'experimental')
  const engine = Game.withRules({ ...RULES, waves: Array(5).fill(scenario.groups), unitStats: Forces.stats })
  for (const unit of ['infantry', 'mortar', 'tesla']) {
    const { type, level, name } = Forces.units[unit]
    const game = engine.newGame('vega')
    game.wave = 4
    game.towers[5] = { unit, type, level, cooldown: 0 }
    engine.start(game)
    while (game.phase === 'running') engine.tick(game, 1 / 60)
    const row = rows.find(r => r.name === name)
    assert.deepEqual([row.shields, row.kills], [game.lives, game.pops], name)
  }
  const classic = all.find(r => r.side === 'classic' && r.name === 'Cannon Lv2')
  const lab = Lab.run({ ...scenario, hero: false, actions: [], towers: [{ pad: 5, type: 'cannon', level: 2 }] })
  assert.deepEqual([classic.shields, classic.kills], [lab.shields, lab.kills])
})

test('short slices reach the same results as one long run', () => {
  const example = LabArsenal.example()
  const sliced = LabArsenal.create(example, 2)
  let slices = 1
  while (!sliced.advance(0)) slices++
  assert.ok(slices > sliced.total * 5)
  assert.deepEqual(sliced.rows, compare(example, 2).rows)
})

test('a verdict ranks shields, cost, kills, ties, and single-side or empty budgets', () => {
  const row = (side, name, shields, spent, extra) => (
    { side, name, path: [], shields, spent, perfect: shields === 20, kills: 30, frames: 1000, firstLeak: shields === 20 ? null : 500, ...extra })
  const ask = (...rows) => LabArsenal.verdict(rows)

  const shields = ask(row('classic', 'Tesla Lv3', 18, 345), row('experimental', 'Tesla', 20, 245))
  assert.equal(shields.winner, 'experimental')
  assert.match(shields.text, /keeps 20\/20 shields/)

  const price = ask(row('experimental', 'Gunner', 20, 95), row('classic', 'Pulse Lv1', 20, 60))
  assert.equal(price.winner, 'classic')
  assert.match(price.text, /35 credits less/)

  const tie = ask(row('classic', 'Pulse Lv1', 16, 60, { firstLeak: 400 }), row('experimental', 'Gunner', 16, 60, { kills: 28 }))
  assert.equal(tie.winner, null)
  assert.match(tie.text, /cost the same/)

  const fallen = ask(row('classic', 'Pulse Lv1', 0, 60, { kills: 4 }), row('experimental', 'Gunner', 0, 95, { kills: 9 }))
  assert.equal(fallen.winner, 'experimental')
  assert.match(fallen.text, /Nothing holds this wave alone/)
  assert.equal(ask(row('classic', 'Pulse Lv1', 0, 60), row('experimental', 'Gunner', 0, 95)).winner, null)
  assert.match(ask(row('experimental', 'Infantry', 4, 40)).text, /Only Squad fits/)
  assert.match(ask().text, /Nothing fits/)
})
