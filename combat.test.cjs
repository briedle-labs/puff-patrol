const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Forces = require('./forces.js')
const Siege = require('./siege.js')

// Slow ships that every site can reach from the first frame keep each test about one weapon.
function battle({ units, ships = ['green'], enemies = {}, team, ...rules }) {
  const crawling = Object.entries({ ...RULES.enemies, ...enemies }).map(([type, spec]) => [type, { ...spec, speed: 20 }])
  const engine = Game.withRules({
    ...RULES, safeEntryPixels: 0, enemies: Object.fromEntries(crawling),
    waves: [ships.map(type => ({ type, count: 1, gap: 0.01 }))],
    unitStats: ({ unit }, { tech }) => ({
      name: unit, damage: 0, interval: 99, range: tech.includes('scope') ? 1000 : 900, sell: 45, ...units[unit]
    }),
    ...rules
  })
  const s = engine.newGame('vega')
  team.forEach((unit, pad) => { s.towers[pad] = { unit, type: 'dart', level: 1, cooldown: 0 } })
  assert.ok(engine.start(s))
  return { engine, s }
}

function run({ engine, s }, frames, divert) {
  const events = []
  for (let i = 0; i < frames; i++) events.push(...engine.tick(s, 1 / 60, divert))
  return events
}

// Every loss of hull or barrier on the leading ship, with the frame it landed on.
function wounds({ engine, s }, frames) {
  const log = [], events = []
  let ship, last
  for (let frame = 1; frame <= frames; frame++) {
    events.push(...engine.tick(s, 1 / 60))
    ship ??= s.enemies[0]
    const left = ship.hp + (ship.barrier || 0)
    if (left < (last ?? ship.maxHp)) log.push({ frame, damage: (last ?? ship.maxHp) - left, lit: !!ship.heat })
    last = left
  }
  return { log, events, ship, damage: log.map(w => w.damage) }
}

test('two rulebooks fight side by side and Classic plays as if it were alone', () => {
  function open(engine) {
    const s = engine.newGame()
    assert.ok(engine.build(s, 0, 'dart'))
    assert.ok(engine.start(s))
    return { engine, s }
  }
  const alone = open(Game)
  run(alone, 1800)
  const siege = open(Game.withRules({
    ...RULES, gold: 500, waves: [RULES.waves[0]],
    towers: { ...RULES.towers, dart: { ...RULES.towers.dart, damage: [6, 12, 18] } }
  }))
  const classic = open(Game)
  const shots = [0, 0]
  for (let i = 0; i < 1800; i++) {
    for (const [side, game] of [siege, classic].entries()) {
      shots[side] += run(game, 1).filter(e => e.kind === 'shot').length
    }
  }
  assert.deepEqual(shots, [12, 36])
  assert.equal(siege.s.phase, 'won')
  assert.equal(siege.s.gold, 500 - 60 + 12 * 3 + RULES.waveBonus)
  assert.equal(classic.s.phase, 'ready')
  assert.deepEqual(classic.s, alone.s)
})

test('a unit fires, aims and sells by its own stats but only Siege can promote it', () => {
  const fight = battle({ units: { sniper: { damage: 30 } }, ships: ['green', 'blue', 'green'], team: [] })
  const { engine, s } = fight
  run(fight, 10)
  s.wave = 30
  s.gold = 5000
  s.tech.push('scope')
  s.towers[4] = { unit: 'sniper', type: 'dart', level: 3, cooldown: 0 }
  const before = structuredClone(s)
  assert.equal(engine.upgrade(s, 4), false)
  assert.equal(engine.evolve(s, 4, 'rail'), false)
  assert.deepEqual(s, before)
  assert.equal(engine.stats(s.towers[4], s).range, 1000)
  assert.ok(engine.aim(s, 4, 'weakest'))
  assert.deepEqual(engine.aimedAt(s, 4).map(e => e.type), ['blue'])
  assert.deepEqual(run(fight, 1).filter(e => e.kind === 'pop').map(e => [e.type, e.pad]), [['blue', 4]])
  const { gold } = s
  assert.ok(engine.sell(s, 4))
  assert.equal(s.gold, gold + 45)
})

test('one hit burns every half second for its full count and then goes out', () => {
  const { log, damage } = wounds(battle({ units: { flame: { damage: 5, burn: 4, ticks: 3 } }, team: ['flame'] }), 400)
  assert.deepEqual(damage, [5, 4, 4, 4])
  assert.deepEqual(log.map(w => w.lit), [true, true, true, false])
  for (let i = 1; i < log.length; i++) assert.ok(Math.abs(log[i].frame - log[0].frame - 30 * i) <= 1)
})

test('rapid fire from two sites keeps one burn going without stacking it or holding it off', () => {
  const fight = battle({
    units: { flame: { burn: 4, ticks: 2, interval: 0.1 } }, team: ['flame', 'flame'],
    enemies: { green: { ...RULES.enemies.green, hp: 5000 } }
  })
  const { damage, ship } = wounds(fight, 600)
  assert.deepEqual(damage, Array(19).fill(4))
  assert.ok(ship.heat)
})

test('the strongest burn wins in either order and its own site earns the kill', () => {
  const units = { acid: { burn: 6, ticks: 4 }, flame: { burn: 2, ticks: 9, interval: 0.3 } }
  for (const team of [['acid', 'flame'], ['flame', 'acid']]) {
    for (const [hp, pulses, killer] of [[20, [6, 6, 6, 6], 'acid'], [27, [6, 6, 6, 6, 2, 2], 'flame']]) {
      const fight = battle({ units, team, enemies: { green: { ...RULES.enemies.green, hp } } })
      const { damage, events } = wounds(fight, 300)
      assert.deepEqual(damage, pulses)
      assert.deepEqual(events.filter(e => e.kind === 'pop').map(e => team[e.pad]), [killer])
    }
  }
})

test('a refresh from a shorter burn of equal heat cannot cut the longer one short', () => {
  const units = { long: { burn: 3, ticks: 5 }, brief: { burn: 3, ticks: 1 } }
  assert.deepEqual(wounds(battle({ units, team: ['long', 'brief'] }), 400).damage, [3, 3, 3, 3, 3])
})

test('plating blunts a burn unless the weapon that lit it pierces', () => {
  const units = { flame: { damage: 9, burn: 10, ticks: 2 }, thermite: { damage: 9, burn: 10, ticks: 2, pierces: true } }
  const enemies = { bulwark: { ...RULES.enemies.bulwark, armor: 7 } }
  for (const [unit, damage] of [['flame', [2, 3, 3]], ['thermite', [9, 10, 10]]]) {
    assert.deepEqual(wounds(battle({ units, enemies, ships: ['bulwark'], team: [unit] }), 200).damage, damage)
  }
})

test('a burn can raise a boss barrier, call its escorts and must then burn through the barrier', () => {
  const regent = { ...RULES.enemies.regent, hp: 40, barrier: 10, escort: 'reaver', count: 2 }
  const fight = battle({ units: { flame: { burn: 10, ticks: 9 } }, ships: ['regent'], enemies: { regent }, team: ['flame'] })
  const hulls = []
  const events = []
  for (let i = 0; i < 200; i++) {
    events.push(...run(fight, 1))
    const boss = fight.s.enemies.find(e => e.type === 'regent')
    const now = boss ? boss.hp + '+' + (boss.barrier || 0) : 'down'
    if (now !== hulls.at(-1)) hulls.push(now)
  }
  assert.deepEqual(hulls, ['40+0', '30+0', '20+10', '20+0', '10+0', 'down'])
  assert.deepEqual(events.filter(e => ['barrier', 'break', 'pop'].includes(e.kind)).map(e => e.kind), ['barrier', 'break', 'pop'])
  assert.deepEqual(fight.s.enemies.map(e => e.type), ['reaver', 'reaver'])
  assert.ok(fight.s.enemies.every(e => e.hp === e.maxHp && !e.heat))
})

test('a burn finishes a ship after its squad is sold, pays once and clears the wave', () => {
  const fight = battle({ units: { flame: { damage: 1, burn: 5, ticks: 9 } }, ships: ['red'], team: ['flame'] })
  const { engine, s } = fight
  run(fight, 1)
  assert.ok(engine.sell(s, 0))
  const { gold } = s
  const events = run(fight, 6000)
  assert.deepEqual(events.map(e => [e.kind, e.type, e.pad]), [['pop', 'red', 0]])
  assert.equal(s.phase, 'won')
  assert.equal(s.gold, gold + RULES.enemies.red.gold + RULES.waveBonus)
  assert.deepEqual([s.pops, s.charge, s.lives], [1, 1, RULES.lives])
})

test('a ship destroyed by its burn leaves the fleet at once while others fly on', () => {
  const units = { flame: { damage: 1, burn: 5, ticks: 9 } }
  const fight = battle({ units, ships: ['red', 'green'], team: ['flame'] })
  const events = run(fight, 60)
  assert.equal(events.filter(e => e.kind === 'pop').length, 1)
  assert.deepEqual(fight.s.enemies.map(e => e.type), ['green'])
})

test('a diverted shot spares the lane and costs exactly one reload', () => {
  const setup = {
    units: { gunner: { damage: 7, interval: 0.25 } }, team: ['gunner'],
    enemies: { green: { ...RULES.enemies.green, hp: 5000 } }
  }
  const normal = run(battle(setup), 600).filter(e => e.kind === 'shot')
  const fight = battle(setup)
  const events = run(fight, 600, (pad, { damage }, events) => events.push({ kind: 'ufo', pad, damage }) > 0)
  assert.deepEqual(events, normal.map(() => ({ kind: 'ufo', pad: 0, damage: 7 })))
  assert.equal(fight.s.enemies[0].hp, 5000)
})

test('only squads that accept the order look up, even with no ship in reach, then return to their target', () => {
  const units = { gunner: { damage: 7, interval: 0.25 }, short: { damage: 7, interval: 0.25, range: 1 } }
  const fight = battle({ units, ships: ['green', 'green'], team: ['gunner', 'gunner', 'short'] })
  const { engine, s } = fight
  assert.ok(engine.aim(s, 0, 'last'))
  const hits = [0, 0, 0]
  const lane = run(fight, 60, pad => pad !== 1 && !!++hits[pad]).filter(e => e.kind === 'shot')
  assert.ok(lane.length && lane.every(e => e.pad === 1))
  assert.deepEqual(hits, [4, 0, 4])
  const [front, back] = s.enemies
  const hull = [front.hp, back.hp]
  s.towers[1] = null
  run(fight, 30)
  assert.equal(front.hp, hull[0])
  assert.ok(back.hp < hull[1])
})

test('declining every diversion leaves a battle exactly as it was', () => {
  const setup = { units: { gunner: { damage: 7, interval: 0.25 } }, ships: ['green', 'boss'], team: ['gunner', 'gunner'] }
  const plain = battle(setup), offered = battle(setup)
  assert.deepEqual(run(offered, 900, () => false), run(plain, 900))
  assert.deepEqual(offered.s, plain.s)
})

function probe(fight, unit, pad = 0) {
  const { engine, s } = fight
  const [ship] = s.enemies
  const before = ship.hp
  s.towers[pad] = { unit, type: Forces.units[unit].type, level: Forces.units[unit].level, cooldown: 0 }
  run(fight, 1)
  assert.ok(engine.sell(s, pad))
  return before - ship.hp
}

test('Acid vulnerability outlives a shorter Cryo or Science slow while preserving the stronger slow', () => {
  const boosted = Math.round(Forces.units.railgun.damage * (1 + Forces.units.acid.brittle))
  const plain = Forces.units.railgun.damage
  const enemies = { green: { ...RULES.enemies.green, hp: 5000 } }

  const afterCryo = battle({ units: Forces.units, unitStats: Forces.stats, enemies, team: [] })
  run(afterCryo, 90)
  probe(afterCryo, 'cryo')
  run(afterCryo, 120)
  probe(afterCryo, 'acid')
  const [ship] = afterCryo.s.enemies
  const start = ship.distanceAlongPath
  run(afterCryo, 18)
  assert.ok(Math.abs(ship.distanceAlongPath - start - 20 * (1 - Forces.units.cryo.slow) * (18 / 60)) < 1e-6)
  run(afterCryo, 27)
  const beforeFull = ship.distanceAlongPath
  run(afterCryo, 1)
  assert.ok(Math.abs(ship.distanceAlongPath - beforeFull - 20 / 60) < 1e-6)
  assert.equal(probe(afterCryo, 'railgun'), boosted)
  run(afterCryo, 118)
  assert.equal(probe(afterCryo, 'railgun'), boosted)
  run(afterCryo, 29)
  assert.equal(probe(afterCryo, 'railgun'), plain)

  const beforeScience = battle({ units: Forces.units, unitStats: Forces.stats, enemies, team: [] })
  run(beforeScience, 90)
  probe(beforeScience, 'acid')
  run(beforeScience, 6)
  probe(beforeScience, 'science')
  run(beforeScience, 127)
  assert.equal(probe(beforeScience, 'railgun'), boosted)
  run(beforeScience, 60)
  assert.equal(probe(beforeScience, 'railgun'), plain)

  const refreshed = battle({ units: Forces.units, unitStats: Forces.stats, enemies, team: [] })
  run(refreshed, 90)
  probe(refreshed, 'acid')
  run(refreshed, 60)
  probe(refreshed, 'cryo')
  run(refreshed, 60)
  probe(refreshed, 'acid')
  run(refreshed, 125)
  assert.equal(probe(refreshed, 'railgun'), boosted)
  run(refreshed, 70)
  assert.equal(probe(refreshed, 'railgun'), plain)
})

test('continuous Cryo chill does not extend Acid vulnerability past three seconds', () => {
  const boosted = Math.round(Forces.units.sniper.damage * (1 + Forces.units.acid.brittle))
  const plain = Forces.units.sniper.damage
  const fight = battle({
    units: Forces.units,
    unitStats: Forces.stats,
    enemies: { green: { ...RULES.enemies.green, hp: 5000 } },
    team: []
  })
  run(fight, 90)
  probe(fight, 'acid')
  run(fight, 120)
  fight.s.towers[0] = { unit: 'cryo', type: 'frost', level: 3, cooldown: 0 }
  run(fight, 34)
  assert.equal(probe(fight, 'sniper', 1), boosted)
  run(fight, 59)
  const [ship] = fight.s.enemies
  const before = ship.distanceAlongPath
  run(fight, 1)
  assert.ok(Math.abs(ship.distanceAlongPath - before - 20 * (1 - Forces.units.cryo.slow) / 60) < 1e-6)
  assert.equal(probe(fight, 'sniper', 1), plain)
})

test('Classic Prism keeps its chill and brittle window and stronger slows remain intact', () => {
  const s = Game.newGame('vega')
  s.wave = 12
  s.gold = 2000
  assert.ok(Game.start(s))
  for (let i = 0; i < 120; i++) Game.tick(s, 1 / 60)
  const [ship] = s.enemies
  assert.equal(ship.type, 'green')
  assert.ok(Game.build(s, 0, 'frost') && Game.upgrade(s, 0) && Game.upgrade(s, 0) && Game.evolve(s, 0, 'prism'))
  Game.tick(s, 1 / 60)
  assert.ok(Game.sell(s, 0))

  for (let i = 0; i < 30; i++) Game.tick(s, 1 / 60)
  const slowedAt = ship.distanceAlongPath
  Game.tick(s, 1 / 60)
  assert.ok(Math.abs(ship.distanceAlongPath - slowedAt - RULES.enemies.green.speed * (1 - RULES.towers.frost.slow) / 60) < 1e-6)
  assert.ok(Game.build(s, 0, 'dart') && Game.upgrade(s, 0) && Game.upgrade(s, 0))
  const hpBoosted = ship.hp
  Game.tick(s, 1 / 60)
  assert.equal(hpBoosted - ship.hp, Math.round(RULES.towers.dart.damage[2] * (1 + RULES.evolutions.frost.prism.brittle)))
  assert.ok(Game.sell(s, 0))

  for (let i = 0; i < 65; i++) Game.tick(s, 1 / 60)
  const normalAt = ship.distanceAlongPath
  Game.tick(s, 1 / 60)
  assert.ok(Math.abs(ship.distanceAlongPath - normalAt - RULES.enemies.green.speed / 60) < 1e-6)
  assert.ok(Game.build(s, 0, 'dart') && Game.upgrade(s, 0) && Game.upgrade(s, 0))
  const hpPlain = ship.hp
  Game.tick(s, 1 / 60)
  assert.equal(hpPlain - ship.hp, RULES.towers.dart.damage[2])

  const cold = Game.newGame('vega')
  cold.wave = 12
  cold.gold = 2000
  assert.ok(Game.discover(cold, 'winter'))
  assert.ok(Game.start(cold))
  for (let i = 0; i < 120; i++) Game.tick(cold, 1 / 60)
  const [target] = cold.enemies
  assert.ok(Game.build(cold, 0, 'frost') && Game.upgrade(cold, 0) && Game.upgrade(cold, 0) && Game.evolve(cold, 0, 'glacier'))
  Game.tick(cold, 1 / 60)
  assert.ok(Game.sell(cold, 0))
  assert.ok(Game.build(cold, 0, 'cannon'))
  Game.tick(cold, 1 / 60)
  const d0 = target.distanceAlongPath
  Game.tick(cold, 1 / 60)
  assert.ok(Math.abs(target.distanceAlongPath - d0 - RULES.enemies.green.speed * (1 - RULES.evolutions.frost.glacier.slow) / 60) < 1e-6)
})

test('Classic Glacier keeps a ship vulnerable after the Prism tower is sold', () => {
  const s = Game.newGame('vega')
  s.wave = 12
  s.gold = 2000
  assert.ok(Game.start(s))
  const fight = { engine:Game, s }
  run(fight, 120)
  const [ship] = s.enemies
  for (const path of ['prism', 'glacier']) {
    assert.ok(Game.build(s, 0, 'frost') && Game.upgrade(s, 0) && Game.upgrade(s, 0) && Game.evolve(s, 0, path))
    run(fight, 1)
    assert.ok(Game.sell(s, 0))
  }
  run(fight, 95)
  assert.ok(Game.build(s, 0, 'dart'))
  const hp = ship.hp
  run(fight, 1)
  assert.equal(hp - ship.hp, Math.round(RULES.towers.dart.damage[0] * (1 + RULES.evolutions.frost.prism.brittle)))
})

test('mid-wave tech grant updates cached shots in place and preserves phase, cooldown and priority', () => {
  const campaign = Siege.create('standard')
  const engine = Siege.engine('standard')
  const { pads } = engine.sector(campaign.game)
  Object.assign(campaign.game, { wave: 7, gold: 1000, lives: 20 })
  assert.ok(Siege.order(campaign, { kind: 'build', pad: 2 }))
  assert.ok(Siege.order(campaign, { kind: 'aim', pad: 2, id: 'last' }))
  assert.ok(Siege.order(campaign, { kind: 'start' }))
  while (campaign.game.phase === 'running' && campaign.game.towers[2].cooldown <= 0) Siege.step(campaign)
  assert.ok(campaign.game.towers[2].cooldown > 0)

  const list = campaign.game.towers
  const squad = campaign.game.towers[2]
  const { cooldown, target } = squad
  const { range } = engine.stats(squad, campaign.game)
  const [ship] = campaign.game.enemies
  Object.assign(ship, { hp: 500, maxHp: 500, x: pads[2][0] + range + 10, y: pads[2][1] })
  campaign.game.enemies = [ship]
  assert.deepEqual(engine.aimedAt(campaign.game, 2), [])

  campaign.salvage = true
  assert.ok(Siege.order(campaign, { kind: 'pause' }))
  assert.ok(Siege.order(campaign, { kind: 'tech', id: 'scope' }))
  assert.equal(campaign.game.phase, 'running')
  assert.equal(campaign.paused, true)
  assert.equal(campaign.game.towers, list)
  assert.equal(campaign.game.towers[2], squad)
  assert.equal(squad.cooldown, cooldown)
  assert.equal(squad.target, target)
  assert.deepEqual(engine.aimedAt(campaign.game, 2), [ship])

  assert.ok(Siege.order(campaign, { kind: 'pause' }))
  let fired = false
  for (let i = 0; i < 60 && !fired; i++) {
    Object.assign(ship, { x: pads[2][0] + range + 10, y: pads[2][1] })
    fired = Siege.step(campaign).some(e => e.kind === 'shot' && e.pad === 2)
  }
  assert.ok(fired)
  assert.ok(ship.hp < 500)

  const splitBattle = battle({
    units: Forces.units,
    unitStats: Forces.stats,
    ships: ['green', 'green'],
    enemies: { green: { ...RULES.enemies.green, hp: 500 } },
    team: []
  })
  run(splitBattle, 90)
  splitBattle.s.towers[0] = { unit: 'infantry', type: 'dart', level: 1, cooldown: 0 }
  const tower = splitBattle.s.towers[0]
  assert.equal(run(splitBattle, 1).filter(e => e.kind === 'shot').length, 1)
  assert.equal(splitBattle.engine.grant(splitBattle.s, 'split'), true)
  assert.equal(splitBattle.s.towers[0], tower)
  const beforeInvalid = structuredClone(splitBattle.s)
  for (const bad of ['split', 'missing', '__proto__', null, ['scope']]) {
    assert.equal(splitBattle.engine.grant(splitBattle.s, bad), false)
  }
  assert.deepEqual(splitBattle.s, beforeInvalid)
  let nextShots = []
  for (let i = 0; i < 40 && !nextShots.length; i++) {
    nextShots = run(splitBattle, 1).filter(e => e.kind === 'shot')
  }
  assert.equal(nextShots.length, 2)
  splitBattle.s.phase = 'won'
  assert.equal(splitBattle.engine.grant(splitBattle.s, 'scope'), false)
})
