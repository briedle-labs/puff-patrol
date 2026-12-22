const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../game.js')
const Lab = require('./runner.js')
const LabSearch = require('./search.js')
const LabUI = require('./ui.js')

const front = 400, middle = 330, back = 260

function ambush(towers, ships, tech = []) {
  const s = Game.newGame('vega')
  s.gold = 9999
  s.tech = tech
  for (const { pad, type, target } of towers) {
    assert.ok(Game.build(s, pad, type))
    if (target) assert.ok(Game.aim(s, pad, target))
  }
  assert.ok(Game.start(s))
  s.queue = []
  s.enemies = ships.map(([distanceAlongPath, hp]) => ({ type: 'blue', lane: 0, hp, maxHp: 18, distanceAlongPath, chill: 0 }))
  const fleet = [...s.enemies]
  const events = Game.tick(s, 1e-6)
  return { s, fleet, events, hulls: fleet.map(e => e.hp) }
}

test('each priority picks its own ship among those in range of the tower', () => {
  const ships = [[front, 18], [middle, 5], [back, 12]]
  for (const [target, hulls] of [
    [undefined, [16, 5, 12]],
    ['first', [16, 5, 12]],
    ['last', [18, 5, 10]],
    ['weakest', [18, 3, 12]]
  ]) {
    const { s, fleet } = ambush([{ pad: 2, type: 'dart', target }], ships)
    assert.deepEqual(fleet.map(e => e.hp), hulls, String(target))
    assert.deepEqual(Game.aimedAt(s, 2), fleet.filter((e, i) => e.hp !== ships[i][1]))
  }
  assert.deepEqual(Game.aimedAt(Game.newGame('vega'), 2), [])
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'weakest' }], [[front, 12], [middle, 5], [back, 5]]).hulls, [12, 3, 5])
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'weakest' }], [[front, 18], [1500, 1]]).hulls, [16, 1])
})

test('a priority reorders only its own pick, so other towers and the fleet keep their order', () => {
  const { s, fleet, hulls } = ambush([{ pad: 0, type: 'dart', target: 'last' }, { pad: 2, type: 'dart' }], [[front, 18], [middle, 18], [back, 18]])
  assert.deepEqual(hulls, [16, 18, 16])
  assert.deepEqual(s.enemies, fleet)
  assert.ok(s.enemies.every((ship, i) => ship === fleet[i]))
})

test('a tower that fires at several ships picks all of them by its priority', () => {
  const ships = [[front, 18], [middle, 9], [300, 12], [back, 4]]
  assert.deepEqual(ambush([{ pad: 2, type: 'dart' }], ships, ['split']).hulls, [16, 7, 12, 4])
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'last' }], ships, ['split']).hulls, [18, 9, 10, 2])
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'weakest' }], ships, ['split']).hulls, [18, 7, 12, 2])
})

test('splash, chain lightning and chill all spread from the ship the priority chose', () => {
  const even = [[front, 18], [middle, 18], [back, 18]]
  assert.deepEqual(ambush([{ pad: 2, type: 'cannon' }], even).hulls, [12, 12, 18])
  assert.deepEqual(ambush([{ pad: 2, type: 'cannon', target: 'last' }], even).hulls, [18, 12, 12])

  const lightning = [[front, 18], [middle, 5], [back, 18]]
  assert.deepEqual(ambush([{ pad: 2, type: 'storm' }], lightning).hulls, [15, 2, 15])
  const weakest = ambush([{ pad: 2, type: 'storm', target: 'weakest' }], lightning)
  assert.deepEqual(weakest.hulls, [15, 2, 18])
  const [opening] = weakest.events.filter(e => e.kind === 'shot')
  assert.deepEqual([opening.x, opening.y, opening.from], [weakest.fleet[1].x, weakest.fleet[1].y, null])

  const chilled = ambush([{ pad: 2, type: 'frost', target: 'last' }], even).fleet.map(e => e.chill > 0)
  assert.deepEqual(chilled, [false, false, true])
})

test('a tower keeps its priority through upgrades, and choosing First leaves it exactly as before', () => {
  const s = Game.newGame('vega')
  s.gold = 9999
  assert.ok(Game.build(s, 2, 'dart'))
  const plain = structuredClone(s.towers[2])
  assert.deepEqual(Game.priorities, ['first', 'last', 'weakest'])
  assert.ok(Game.aim(s, 2, 'weakest'))
  assert.ok(Game.upgrade(s, 2))
  assert.equal(s.towers[2].target, 'weakest')
  assert.ok(Game.aim(s, 2, 'first'))
  assert.deepEqual(s.towers[2], { ...plain, level: 2 })
  for (const [pad, target] of [[2, 'random'], [2, ['last']], [2, undefined], [3, 'last'], [99, 'last']]) {
    assert.equal(Game.aim(s, pad, target), false, JSON.stringify([pad, target]))
  }
  assert.deepEqual(s.towers[2], { ...plain, level: 2 })
})

test('the Lab keeps First out of links and carries Last and Weakest through links and replays', () => {
  const base = { ...Lab.scenario(7), budget: 400 }
  const plain = { ...base, towers: [{ pad: 2, type: 'cannon', level: 2 }, { pad: 5, type: 'storm', level: 1 }] }
  const first = { ...base, towers: [{ pad: 2, type: 'cannon', level: 2, target: 'first' }, { pad: 5, type: 'storm', level: 1 }] }
  assert.equal(Lab.encode(first), Lab.encode(plain))
  assert.deepEqual(Lab.decode(Lab.encode(first)), plain)
  assert.deepEqual(Lab.run(first), Lab.run(plain))

  const aimed = { ...base, towers: [{ pad: 2, type: 'cannon', level: 2, target: 'last' }, { pad: 5, type: 'storm', level: 1, target: 'weakest' }] }
  assert.deepEqual(Lab.decode(Lab.encode(aimed)), aimed)
  const session = Lab.create(aimed)
  for (let i = 0; i < 900; i++) Lab.step(session)
  const copy = Lab.snapshot(session)
  while (!copy.done) Lab.step(copy)
  assert.deepEqual(Lab.result(copy), Lab.run(Lab.decode(Lab.encode(aimed))))

  for (const target of ['random', 7, null, 'First']) {
    const bad = { ...base, towers: [{ pad: 2, type: 'cannon', level: 1, target }] }
    assert.throws(() => Lab.create(bad), /first, last or weakest/, String(target))
  }
})

test('aiming one tower can turn a lost wave into a perfect one', () => {
  const lone = (wave, tower) => Game.priorities.map(target => Lab.run({ ...Lab.scenario(wave), budget: 345, towers: [{ ...tower, target }] }))
  const cannon = lone(8, { pad: 8, type: 'cannon', level: 2 })
  assert.deepEqual(cannon.map(r => r.shields), [0, 20, 10])
  assert.equal(cannon[1].perfect, true)
  const tesla = lone(6, { pad: 4, type: 'storm', level: 3 })
  assert.deepEqual(tesla.map(r => r.perfect), [false, false, true])
})

test('search holds each pad\'s priority on every plan instead of multiplying plans', () => {
  const plain = { ...Lab.scenario(5), budget: 400, towers: [{ pad: 2, type: 'storm', level: 1 }, { pad: 8, type: 'dart', level: 2 }] }
  const aimed = { ...plain, towers: [{ pad: 2, type: 'storm', level: 1, target: 'weakest' }, { pad: 8, type: 'dart', level: 2, target: 'first' }] }
  const before = LabSearch.plans(plain)
  const plans = LabSearch.plans(aimed)
  assert.equal(plans.length, before.length)
  assert.deepEqual(plans[0], [{ pad: 2, type: 'storm', level: 1, target: 'weakest' }, { pad: 8, type: 'dart', level: 2 }])
  const strip = towers => towers.map(({ pad, type, level }) => ({ pad, type, level }))
  assert.deepEqual(plans.map(strip), before)
  for (const towers of plans) for (const t of towers) assert.equal(t.target, t.pad === 2 ? 'weakest' : undefined)

  const found = LabSearch.find(aimed, { limit: 20 })
  assert.deepEqual(found.result, Lab.run(found.scenario))
  assert.ok(found.scenario.towers.every(t => t.target === (t.pad === 2 ? 'weakest' : undefined)))
})

test('Lab edits keep a tower\'s priority and summaries name only the ones that differ from First', () => {
  const rules = require('../rules.js')
  assert.deepEqual(Object.keys(LabUI.TARGETS), Game.priorities)
  const start = { ...Lab.scenario(5), budget: 1000, towers: [{ pad: 2, type: 'storm', level: 1 }, { pad: 5, type: 'dart', level: 1 }] }
  const aimed = LabUI.setTowerTarget(start, 2, 'last')
  assert.equal(aimed.ok, true)
  assert.deepEqual(aimed.scenario.towers[0], { pad: 2, type: 'storm', level: 1, target: 'last' })
  assert.deepEqual(start.towers[0], { pad: 2, type: 'storm', level: 1 })
  assert.deepEqual(LabUI.cloneScenario(aimed.scenario), aimed.scenario)
  assert.equal(LabUI.upgradeTower(aimed.scenario, 2, rules).scenario.towers[0].target, 'last')
  assert.equal(LabUI.downgradeTower(LabUI.upgradeTower(aimed.scenario, 2, rules).scenario, 2).scenario.towers[0].target, 'last')
  assert.deepEqual(LabUI.placeTower(aimed.scenario, 2, 'cannon', rules).scenario.towers[0], { pad: 2, type: 'cannon', level: 1, target: 'last' })
  assert.deepEqual(LabUI.setTowerTarget(aimed.scenario, 2, 'first').scenario.towers[0], { pad: 2, type: 'storm', level: 1 })
  assert.equal(LabUI.setTowerTarget(start, 3, 'last').ok, false)
  assert.equal(LabUI.setTowerTarget(start, 2, 'random').ok, false)
  assert.equal(LabUI.summarizeTowers(start.towers, rules), 'Tesla Lv1 (P3) + Pulse Lv1 (P6)')
  assert.equal(LabUI.summarizeTowers(aimed.scenario.towers, rules), 'Tesla Lv1 (P3, Last) + Pulse Lv1 (P6)')
})
