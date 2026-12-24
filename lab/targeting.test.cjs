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

test('each priority picks its own ship among those in range', () => {
  const ships = [[front, 18], [middle, 5], [back, 12]]
  for (const [target, hulls] of [[undefined, [16, 5, 12]], ['first', [16, 5, 12]], ['last', [18, 5, 10]], ['weakest', [18, 3, 12]]]) {
    const { s, fleet } = ambush([{ pad: 2, type: 'dart', target }], ships)
    assert.deepEqual(fleet.map(e => e.hp), hulls, String(target))
    assert.deepEqual(Game.aimedAt(s, 2), fleet.filter((e, i) => e.hp !== ships[i][1]))
  }
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'weakest' }], [[front, 12], [middle, 5], [back, 5]]).hulls, [12, 3, 5])
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'weakest' }], [[front, 18], [1500, 1]]).hulls, [16, 1])
  assert.deepEqual(ambush([{ pad: 1, type: 'dart', target: 'last' }, { pad: 2, type: 'dart', target: 'first' }], [[350, 18], [320, 5], [290, 12]]).hulls, [16, 5, 10])
  assert.deepEqual(ambush([{ pad: 2, type: 'dart', target: 'last' }], ships, ['split']).hulls, [18, 3, 10])
})

test('splash, chain lightning and chill spread from the ship the priority chose', () => {
  const even = [[front, 18], [middle, 18], [back, 18]]
  assert.deepEqual(ambush([{ pad: 2, type: 'cannon', target: 'last' }], even).hulls, [18, 12, 12])
  const weakest = ambush([{ pad: 2, type: 'storm', target: 'weakest' }], [[front, 18], [middle, 5], [back, 18]])
  assert.deepEqual(weakest.hulls, [15, 2, 18])
  const [opening] = weakest.events.filter(e => e.kind === 'shot')
  assert.deepEqual([opening.x, opening.y, opening.from], [weakest.fleet[1].x, weakest.fleet[1].y, null])
  assert.deepEqual(ambush([{ pad: 2, type: 'frost', target: 'last' }], even).fleet.map(e => e.chill > 0), [false, false, true])
})

test('the Lab keeps First out of links, carries Last/Weakest through replays, and rejects invalid priorities', () => {
  const base = { ...Lab.scenario(7), budget: 400 }
  const plain = { ...base, towers: [{ pad: 2, type: 'cannon', level: 2 }, { pad: 5, type: 'storm', level: 1 }] }
  const first = { ...base, towers: [{ pad: 2, type: 'cannon', level: 2, target: 'first' }, { pad: 5, type: 'storm', level: 1 }] }
  assert.equal(Lab.encode(first), Lab.encode(plain))

  const aimed = { ...base, towers: [{ pad: 2, type: 'cannon', level: 2, target: 'last' }, { pad: 5, type: 'storm', level: 1, target: 'weakest' }] }
  assert.deepEqual(Lab.decode(Lab.encode(aimed)), aimed)
  assert.throws(() => Lab.create({ ...base, towers: [{ pad: 2, type: 'cannon', level: 1, target: 'random' }] }), /first, last or weakest/)
})

test('search holds each pad priority on every plan instead of multiplying plans', () => {
  const plain = { ...Lab.scenario(5), budget: 400, towers: [{ pad: 2, type: 'storm', level: 1 }, { pad: 8, type: 'dart', level: 2 }] }
  const aimed = { ...plain, towers: [{ pad: 2, type: 'storm', level: 1, target: 'weakest' }, { pad: 8, type: 'dart', level: 2, target: 'first' }] }
  const plans = LabSearch.plans(aimed)
  assert.equal(plans.length, LabSearch.plans(plain).length)
  assert.deepEqual(plans[0], [{ pad: 2, type: 'storm', level: 1, target: 'weakest' }, { pad: 8, type: 'dart', level: 2 }])
  for (const towers of plans) for (const t of towers) assert.equal(t.target, t.pad === 2 ? 'weakest' : undefined)
})

test('Lab UI edits keep a tower priority and summaries name only non-First priorities', () => {
  const rules = require('../rules.js')
  const start = { ...Lab.scenario(5), budget: 1000, towers: [{ pad: 2, type: 'storm', level: 1 }, { pad: 5, type: 'dart', level: 1 }] }
  const aimed = LabUI.setTowerTarget(start, 2, 'last')
  assert.deepEqual(aimed.scenario.towers[0], { pad: 2, type: 'storm', level: 1, target: 'last' })
  assert.equal(LabUI.upgradeTower(aimed.scenario, 2, rules).scenario.towers[0].target, 'last')
  assert.equal(LabUI.downgradeTower(LabUI.upgradeTower(aimed.scenario, 2, rules).scenario, 2).scenario.towers[0].target, 'last')
  assert.deepEqual(LabUI.placeTower(aimed.scenario, 2, 'cannon', rules).scenario.towers[0], { pad: 2, type: 'cannon', level: 1, target: 'last' })
  assert.deepEqual(LabUI.setTowerTarget(aimed.scenario, 2, 'first').scenario.towers[0], { pad: 2, type: 'storm', level: 1 })
  assert.equal(LabUI.setTowerTarget(start, 3, 'last').ok, false)
  assert.equal(LabUI.setTowerTarget(start, 2, 'random').ok, false)
  assert.equal(LabUI.summarizeTowers(start.towers, rules), 'Tesla Lv1 (P3) + Pulse Lv1 (P6)')
  assert.equal(LabUI.summarizeTowers(aimed.scenario.towers, rules), 'Tesla Lv1 (P3, Last) + Pulse Lv1 (P6)')
})
