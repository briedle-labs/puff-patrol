const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const Lab = require('./runner.js')
const Game = require('../game.js')
const Drill = require('../hero.js')
const RULES = require('../rules.js')

const bend = { x: 252, y: 350 }

function finish(session) {
  while (!session.done) Lab.step(session)
  return Lab.result(session)
}

function bossFight() {
  const s = Lab.scenario(12)
  s.budget = 2415
  s.towers = [0, 1, 2, 3, 4, 5, 8].map(pad => ({ pad, type: 'storm', level: 3 }))
  const session = Lab.create(s)
  while (!Lab.step(session).some(e => e.kind === 'barrier')) assert.ok(!session.done)
  return session
}

test('a scenario is a fresh normal Vega wave and the preset is the hero drill', () => {
  const s = Lab.scenario()
  assert.deepEqual(s, {
    v: 1, revision: Lab.revision, wave: 5, budget: 350,
    groups: Game.wavePlan(5, 'vega'), towers: [], hero: false, actions: []
  })
  s.groups[0].count = 99
  assert.deepEqual(Lab.scenario().groups, Game.wavePlan(5, 'vega'))
  assert.equal(RULES.waves[4][0].count, 12)
  assert.deepEqual(Lab.scenario(12).groups.map(g => g.type), ['green', 'boss', 'yellow'])
  const p = Lab.preset()
  assert.deepEqual(p.groups.at(-1), { type: 'blink', count: 1, gap: 1 })
  assert.deepEqual(p.towers, [{ pad: Drill.tesla.pad, type: 'storm', level: Drill.tesla.level }])
  assert.equal(p.hero, true)
  assert.throws(() => Lab.scenario(31), /wave from 1 to 30/)
})

test('target practice gives each priority a wave only it can hold at the same price', () => {
  for (const [wave, budget, shields] of [[8, 180, [0, 20, 10]], [6, 345, [17, 14, 20]], [9, 345, [20, 14, 17]]]) {
    const scenario = Lab.decode('#aim=' + wave)
    assert.deepEqual(scenario.groups, Game.wavePlan(wave, 'vega'))
    assert.equal(scenario.budget, budget)
    assert.equal(scenario.towers.length, 1)
    assert.equal(Lab.run(scenario).perfect, false)
    const tower = scenario.towers[0]
    const scores = ['first', 'last', 'weakest'].map(target => {
      const setup = { ...scenario, towers: [{ ...tower, target }] }
      const result = Lab.run(Lab.decode(Lab.encode(setup)))
      assert.equal(result.spent, budget)
      return result.shields
    })
    assert.deepEqual(scores, shields)
  }
  for (const junk of ['#aim=0', '#aim=12', '#aim=8extra']) assert.throws(() => Lab.decode(junk))
})

test('the preset replays the hero drill frame for frame, idle, early and late', () => {
  for (const [frame, outcome] of [[null, 'leaked'], [0, 'perfect'], [20 * 60, 'leaked']]) {
    const scenario = Lab.preset()
    if (frame !== null) scenario.actions.push({ frame, kind: 'move', ...bend })
    const session = Lab.create(scenario)
    const drill = Drill.create()
    assert.ok(Drill.start(drill))
    assert.deepEqual([session.hero.x, session.hero.y], Drill.soldier.start)
    for (let f = 0; !session.done; f++) {
      if (f === frame) Drill.command(drill, bend.x, bend.y)
      assert.deepEqual(Lab.step(session), Drill.step(drill, 1 / 60))
    }
    assert.equal(Drill.status(drill), outcome)
    assert.equal(session.game.gold - drill.game.gold, 350 - session.spent)
    assert.deepEqual({ ...session.game, gold: 0 }, { ...drill.game, gold: 0 })
    assert.deepEqual(session.hero, drill.hero)
    assert.equal(Lab.result(session).perfect, outcome === 'perfect')
  }
})

test('a sandbox run without the hero matches the engine ticking the same wave at 60Hz', () => {
  const cases = [
    [1, [{ pad: 0, type: 'dart', level: 1 }]],
    [5, [{ pad: 2, type: 'storm', level: 2 }, { pad: 5, type: 'frost', level: 1 }]],
    [10, [{ pad: 1, type: 'cannon', level: 3 }]]
  ]
  for (const [wave, towers] of cases) {
    const scenario = { ...Lab.scenario(wave), towers }
    const session = Lab.create(scenario)
    const result = finish(session)
    const direct = Game.newGame('vega')
    direct.wave = wave - 1
    direct.gold = scenario.budget
    for (const { pad, type, level } of towers) {
      assert.ok(Game.build(direct, pad, type))
      for (let l = 1; l < level; l++) assert.ok(Game.upgrade(direct, pad))
    }
    assert.ok(Game.start(direct))
    let frames = 0
    while (direct.phase === 'running') { Game.tick(direct, 1 / 60); frames++ }
    assert.deepEqual(session.game, direct)
    assert.equal(result.frames, frames)
    assert.equal(result.shields, direct.lives)
    assert.equal(result.kills, direct.pops)
  }
})

test('one legal Tesla on each Vega pad: the best clears nine waves perfectly and each wave matches a sandbox run', () => {
  const rows = Lab.tesla()
  assert.deepEqual(rows.map(r => r.pad), [...RULES.sectors.vega.pads.keys()])
  const best = rows.reduce((a, b) => b.perfectWaves > a.perfectWaves ? b : a)
  assert.equal(best.perfectWaves, 9)
  assert.equal(best.firstLeakWave, 10)
  assert.match(best.breach.text, /^Wave 10 at \d+\.\ds: a \w+ ship got past the level 3 Tesla/)
  for (const row of rows) {
    assert.equal(row.spent, RULES.towers.storm.cost * row.level)
    assert.equal(row.shields, Math.max(0, RULES.lives - row.waves.reduce((sum, w) => sum + w.lost, 0)))
    assert.equal(row.perfectWaves, row.waves.filter(w => !w.lost).length)
    assert.equal(row.firstLeakWave, row.waves.find(w => w.lost)?.wave ?? null)
    for (const w of row.waves) {
      const r = Lab.run({ ...Lab.scenario(w.wave), towers: [{ pad: row.pad, type: 'storm', level: w.level }] })
      if (row.shields === 0 && w === row.waves.at(-1)) assert.ok(r.lost >= w.lost, `pad ${row.pad} fell in wave ${w.wave}`)
      else assert.deepEqual([r.lost, r.kills, r.frames], [w.lost, w.kills, w.frames], `pad ${row.pad} wave ${w.wave}`)
    }
  }
})

test('branching the wave 12 boss fight: a strike on the barrier wins, holding fire loses, and both match a replay from the start', () => {
  const saved = bossFight()
  const before = structuredClone(saved)
  const outcomes = []
  for (const strike of [true, false]) {
    const branch = Lab.snapshot(saved)
    if (strike) {
      const boss = branch.game.enemies.find(e => e.type === 'boss')
      assert.deepEqual(Lab.act(branch, { kind: 'strike', x: boss.x, y: boss.y }).map(e => e.kind), ['strike', 'break'])
    }
    const result = finish(branch)
    const replay = Lab.create(branch.scenario)
    assert.deepEqual(finish(replay), result)
    assert.deepEqual(replay.game, branch.game)
    outcomes.push([result.perfect, result.shields, result.strikes])
  }
  assert.deepEqual(outcomes, [[true, 20, 1], [false, 0, 0]])
  assert.deepEqual(saved, before)
  assert.deepEqual(Lab.run(saved.scenario), finish(saved))
})

test('a snapshot taken while ships still wait to launch plays on exactly like the original', () => {
  const session = Lab.create(Lab.preset())
  for (let i = 0; i < 300; i++) Lab.step(session)
  assert.ok(session.game.queue.length > 1)
  const copy = Lab.snapshot(session)
  Lab.act(copy, { kind: 'move', ...bend })
  assert.equal(session.hero.target, null)
  assert.deepEqual(session.scenario.actions, [])
  const original = Lab.snapshot(session)
  assert.deepEqual(finish(original), Lab.run(Lab.preset()))
  assert.notDeepEqual(finish(copy), finish(session))
})

test('taking over keeps earlier inputs, drops the old future and replays the new line', () => {
  const scenario = Lab.preset()
  scenario.actions = [{ frame: 0, kind: 'move', x: 180, y: 200 }, { frame: 900, kind: 'move', ...bend }, { frame: 1200, kind: 'strike', x: 400, y: 300 }]
  const session = Lab.create(scenario)
  while (session.frame < 600) Lab.step(session)
  assert.deepEqual(Lab.act(session, { kind: 'move', x: 300.4, y: 249.6 }), [])
  assert.deepEqual(Lab.act(session, { kind: 'move', ...bend }), [])
  assert.deepEqual(session.scenario.actions, [scenario.actions[0], { frame: 600, kind: 'move', x: 300, y: 250 }, { frame: 600, kind: 'move', ...bend }])
  assert.equal(scenario.actions.length, 3)
  const live = finish(session)
  assert.deepEqual(Lab.run(session.scenario), live)
  assert.throws(() => Lab.act(session, { kind: 'move', x: 1, y: 1 }), /ended/)
  const scheduled = Lab.create(scenario)
  assert.deepEqual(Lab.act(scheduled, { kind: 'strike', x: 450, y: 300 }), [])
  assert.deepEqual(scheduled.scenario.actions, scenario.actions)
  const solo = Lab.create(Lab.scenario())
  assert.deepEqual(Lab.act(solo, { kind: 'strike', x: 450, y: 300 }), [])
  assert.deepEqual(solo.scenario.actions, [])
  assert.throws(() => Lab.act(solo, { kind: 'move', x: 1, y: 1 }), /move with the hero/)
  assert.throws(() => Lab.act(solo, { kind: 'strike', x: 901, y: 1 }), /on the board/)
  assert.throws(() => Lab.act(solo, { kind: 'strike', x: '5', y: 1 }), /on the board/)
})

test('setups round-trip through a link and junk, oversize, illegal or other-revision setups are refused', () => {
  const scenario = Lab.preset()
  scenario.actions.push({ frame: 0, kind: 'move', ...bend }, { frame: 12, kind: 'strike', x: 400.5, y: 300 })
  const link = Lab.encode(scenario)
  assert.match(link, /^#lab=[\w-]+$/)
  assert.deepEqual(Lab.decode(link), scenario)
  assert.deepEqual(Lab.run(Lab.decode(link)), Lab.run(scenario))
  const shuffled = { ...scenario, actions: [...scenario.actions].reverse() }
  assert.deepEqual(Lab.decode(Lab.encode(shuffled)), scenario)
  assert.deepEqual(Lab.run(shuffled), Lab.run(scenario))
  const wrap = data => '#lab=' + Buffer.from(JSON.stringify(data)).toString('base64url')
  for (const junk of ['', '#', '#lab=', '#lab=!!', '#lab=A', '#lab=AAAA', '#remix=vega.500.20.12', '#lab=' + 'A'.repeat(Lab.limits.hash), wrap('nope'), wrap(null), 42]) {
    assert.throws(() => Lab.decode(junk), Error, String(junk).slice(0, 40))
  }
  const bad = [
    [{ v: 2 }, /format/],
    [{ revision: 'abc' }, /rules abc/],
    [{ wave: 0 }, /wave/],
    [{ budget: -1 }, /budget/],
    [{ groups: [] }, /groups/],
    [{ groups: [{ type: 'ufo', count: 1, gap: 1 }] }, /groups/],
    [{ groups: [{ type: 'red', count: 0, gap: 1 }] }, /groups/],
    [{ groups: [{ type: 'red', count: 5, gap: 0 }] }, /groups/],
    [{ groups: Array(3).fill({ type: 'red', count: 99, gap: 1 }) }, /at most 200 ships/],
    [{ towers: [{ pad: 10, type: 'storm', level: 1 }] }, /pads/],
    [{ towers: [{ pad: 1, type: 'storm', level: 4 }] }, /level 1 to 3/],
    [{ towers: [{ pad: 1, type: 'laser', level: 1 }] }, /known towers/],
    [{ towers: [{ pad: 1, type: 'dart', level: 1 }, { pad: 1, type: 'frost', level: 1 }] }, /one tower on each pad/],
    [{ towers: [{ pad: 1, type: 'storm', level: 3 }, { pad: 2, type: 'dart', level: 1 }] }, /cost 405 credits but the budget is 350/],
    [{ hero: 'yes' }, /hero/],
    [{ hero: false, actions: [{ frame: 0, kind: 'move', x: 1, y: 1 }] }, /Moves need the hero/],
    [{ actions: [{ frame: -1, kind: 'strike', x: 1, y: 1 }] }, /strikes/],
    [{ actions: [{ frame: 0, kind: 'strike', x: 1, y: 600 }] }, /strikes/],
    [{ actions: Array(101).fill({ frame: 0, kind: 'strike', x: 1, y: 1 }) }, /at most 100/]
  ]
  for (const [change, message] of bad) {
    const setup = { ...Lab.preset(), ...change }
    assert.throws(() => Lab.create(setup), message, JSON.stringify(change))
    assert.throws(() => Lab.encode(setup), message)
    assert.throws(() => Lab.decode(wrap(setup)), message)
  }
  assert.throws(() => Lab.create(null), /object/)
  assert.equal(Lab.create({ ...Lab.scenario(), towers: [{ pad: 1, type: 'storm', level: 3 }], budget: 345 }).game.gold, 0)
})

test('runs are isolated: inputs, rules and later runs never change', () => {
  const rules = JSON.stringify(RULES)
  const scenario = Lab.preset()
  scenario.actions.push({ frame: 0, kind: 'move', ...bend })
  const copy = structuredClone(scenario)
  const first = Lab.run(scenario)
  Lab.run({ ...Lab.scenario(10), towers: [{ pad: 1, type: 'cannon', level: 3 }] })
  const sweep = Lab.tesla()
  assert.deepEqual(Lab.run(scenario), first)
  assert.deepEqual(scenario, copy)
  assert.deepEqual(Lab.tesla(), sweep)
  assert.equal(JSON.stringify(RULES), rules)
})

test('the runner loads as a classic browser script after the game scripts', () => {
  const context = vm.createContext({ structuredClone, btoa, atob })
  for (const file of ['rules.js', 'blitz.js', 'game.js', 'hero.js', 'lab/runner.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file })
  }
  const browser = vm.runInContext('Lab', context)
  assert.equal(browser.revision, Lab.revision)
  assert.deepEqual(JSON.parse(JSON.stringify(browser.run(browser.decode(Lab.encode(Lab.preset()))))), Lab.run(Lab.preset()))
})
