const test = require('node:test')
const assert = require('node:assert/strict')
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

test('target practice decodes #aim=8 and gives different outcomes per priority', () => {
  const scenario = Lab.decode('#aim=8')
  assert.deepEqual(scenario.groups, Game.wavePlan(8, 'vega'))
  assert.equal(scenario.budget, 180)
  const tower = scenario.towers[0]
  const scores = ['first', 'last', 'weakest'].map(target => {
    const setup = { ...scenario, towers: [{ ...tower, target }] }
    return Lab.run(Lab.decode(Lab.encode(setup))).shields
  })
  assert.deepEqual(scores, [0, 20, 10])
  assert.throws(() => Lab.decode('#aim=0'))
  assert.throws(() => Lab.decode('#aim=8extra'))
})

test('the preset replays the hero drill frame for frame', () => {
  const scenario = Lab.preset()
  scenario.actions.push({ frame: 0, kind: 'move', ...bend })
  const session = Lab.create(scenario)
  const drill = Drill.create()
  assert.ok(Drill.start(drill))
  for (let f = 0; !session.done; f++) {
    if (f === 0) Drill.command(drill, bend.x, bend.y)
    assert.deepEqual(Lab.step(session), Drill.step(drill, 1 / 60))
  }
  assert.equal(Drill.status(drill), 'perfect')
  assert.deepEqual({ ...session.game, gold: 0 }, { ...drill.game, gold: 0 })
  assert.deepEqual(session.hero, drill.hero)
  assert.equal(Lab.result(session).perfect, true)
})

test('one legal Tesla on each Vega pad finds the nine-wave leader and records its breach', () => {
  const rows = Lab.tesla()
  assert.equal(rows.length, RULES.sectors.vega.pads.length)
  const best = rows.reduce((a, b) => b.perfectWaves > a.perfectWaves ? b : a)
  assert.deepEqual([best.perfectWaves, best.firstLeakWave], [9, 10])
  assert.match(best.breach.text, /^Wave 10 at \d+\.\ds: a \w+ ship got past the level 3 Tesla/)
  for (const row of rows) {
    assert.equal(row.spent, RULES.towers.storm.cost * row.level)
    assert.equal(row.shields, Math.max(0, RULES.lives - row.waves.reduce((sum, w) => sum + w.lost, 0)))
  }
})

test('branching the wave 12 boss fight from a snapshot matches a full replay', () => {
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
    outcomes.push([result.perfect, result.shields, result.strikes])
  }
  assert.deepEqual(outcomes, [[true, 20, 1], [false, 0, 0]])
  assert.deepEqual(saved, before)
})

test('taking over keeps earlier inputs, drops the old future and rejects illegal actions', () => {
  const scenario = Lab.preset()
  scenario.actions = [{ frame: 0, kind: 'move', x: 180, y: 200 }, { frame: 900, kind: 'move', ...bend }]
  const session = Lab.create(scenario)
  while (session.frame < 600) Lab.step(session)
  assert.deepEqual(Lab.act(session, { kind: 'move', x: 300.4, y: 249.6 }), [])
  assert.deepEqual(session.scenario.actions, [scenario.actions[0], { frame: 600, kind: 'move', x: 300, y: 250 }])
  assert.deepEqual(Lab.run(session.scenario), finish(session))
  assert.throws(() => Lab.act(session, { kind: 'move', x: 1, y: 1 }), /ended/)

  const future = [{ frame: 900, kind: 'strike', x: 450, y: 300 }]
  const solo = Lab.create({ ...Lab.scenario(), actions: future })
  assert.deepEqual(Lab.act(solo, { kind: 'strike', x: 450, y: 300 }), [])
  assert.deepEqual(solo.scenario.actions, future)
  assert.throws(() => Lab.act(solo, { kind: 'move', x: 1, y: 1 }), /move with the hero/)
  assert.throws(() => Lab.act(solo, { kind: 'strike', x: 901, y: 1 }), /on the board/)
})

test('setups round-trip through links and reject malformed, over-budget, duplicate-pad or stale setups', () => {
  const scenario = Lab.preset()
  scenario.actions.push({ frame: 0, kind: 'move', ...bend }, { frame: 12, kind: 'strike', x: 400.5, y: 300 })
  const link = Lab.encode(scenario)
  assert.deepEqual(Lab.decode(link), scenario)
  assert.deepEqual(Lab.decode(Lab.encode({ ...scenario, actions: [...scenario.actions].reverse() })), scenario)

  const wrap = data => '#lab=' + Buffer.from(JSON.stringify(data)).toString('base64url')
  for (const junk of ['', '#lab=!!', '#lab=AAAA', '#lab=' + 'A'.repeat(Lab.limits.hash), wrap(null), 42]) {
    assert.throws(() => Lab.decode(junk), Error)
  }
  const bad = [
    [{ v: 2 }, /format/],
    [{ revision: 'abc' }, /rules abc/],
    [{ wave: 0 }, /wave/],
    [{ budget: -1 }, /budget/],
    [{ groups: [] }, /groups/],
    [{ groups: Array(3).fill({ type: 'red', count: 99, gap: 1 }) }, /at most 200 ships/],
    [{ towers: [{ pad: 1, type: 'laser', level: 1 }] }, /known towers/],
    [{ towers: [{ pad: 1, type: 'dart', level: 1 }, { pad: 1, type: 'frost', level: 1 }] }, /one tower on each pad/],
    [{ towers: [{ pad: 1, type: 'storm', level: 3 }, { pad: 2, type: 'dart', level: 1 }] }, /budget/],
    [{ hero: false, actions: [{ frame: 0, kind: 'move', x: 1, y: 1 }] }, /Moves need the hero/],
    [{ actions: Array(101).fill({ frame: 0, kind: 'strike', x: 1, y: 1 }) }, /at most 100/]
  ]
  for (const [change, message] of bad) {
    assert.throws(() => Lab.create({ ...Lab.preset(), ...change }), message, JSON.stringify(change))
  }
  assert.throws(() => Lab.scenario(31), /wave from 1 to 30/)
  assert.throws(() => Lab.create(null), /object/)
})
