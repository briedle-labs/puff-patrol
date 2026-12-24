const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Forces = require('./forces.js')
const Siege = require('./siege.js')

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

function probe(fight, unit, pad = 0) {
  const { engine, s } = fight
  const [ship] = s.enemies
  const before = ship.hp
  s.towers[pad] = { unit, type: Forces.units[unit].type, level: Forces.units[unit].level, cooldown: 0 }
  run(fight, 1)
  assert.ok(engine.sell(s, pad))
  return before - ship.hp
}

test('two rulebooks fight side by side and Classic plays as if it were alone', () => {
  const open = engine => {
    const s = engine.newGame()
    assert.ok(engine.build(s, 0, 'dart') && engine.start(s))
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
    for (const [side, game] of [siege, classic].entries()) shots[side] += run(game, 1).filter(e => e.kind === 'shot').length
  }
  assert.deepEqual([shots, siege.s.phase, classic.s.phase], [[12, 36], 'won', 'ready'])
  assert.deepEqual(classic.s, alone.s)
})

test('a unit fires, aims and sells by its own stats but only Siege can promote it', () => {
  const fight = battle({ units: { sniper: { damage: 30 } }, ships: ['green', 'blue', 'green'], team: [] })
  const { engine, s } = fight
  run(fight, 10)
  Object.assign(s, { wave: 30, gold: 5000 })
  s.tech.push('scope')
  s.towers[4] = { unit: 'sniper', type: 'dart', level: 3, cooldown: 0 }
  assert.deepEqual([engine.upgrade(s, 4), engine.evolve(s, 4, 'rail'), engine.stats(s.towers[4], s).range], [false, false, 1000])
  assert.ok(engine.aim(s, 4, 'weakest'))
  assert.deepEqual(run(fight, 1).filter(e => e.kind === 'pop').map(e => [e.type, e.pad]), [['blue', 4]])
  const { gold } = s
  assert.ok(engine.sell(s, 4))
  assert.equal(s.gold, gold + 45)
})

test('strongest burn wins, rapid hits do not starve it, weaker burns take over, and burns can trigger a boss barrier', () => {
  const units = { acid: { burn: 6, ticks: 2 }, flame: { burn: 2, ticks: 5, interval: 0.2 } }
  const { damage } = wounds(battle({ units, team: ['acid', 'flame'], enemies: { green: { ...RULES.enemies.green, hp: 50 } } }), 250)
  assert.deepEqual(damage.slice(0, 5), [6, 6, 2, 2, 2])
  const rapid = wounds(battle({ units: { torch: { burn: 4, ticks: 3, interval: 0.1 } }, team: ['torch'], enemies: { green: { ...RULES.enemies.green, hp: 50 } } }), 120)
  assert.deepEqual(rapid.log.slice(0, 3).map(w => [w.frame, w.damage]), [[32, 4], [62, 4], [92, 4]])
  const equal = { long: { burn: 3, ticks: 5 }, brief: { burn: 3, ticks: 1 } }
  const { damage: eqDmg, log } = wounds(battle({ units: equal, team: ['long', 'brief'] }), 400)
  assert.deepEqual(eqDmg, [3, 3, 3, 3, 3])
  assert.equal(log.at(-1).lit, false)

  const bossFight = battle({ units: { torch: { damage: 1, burn: 150, ticks: 4 } }, ships: ['boss'], team: ['torch'] })
  const bossEvents = run(bossFight, 300)
  assert.ok(bossEvents.some(e => e.kind === 'barrier'))
})

test('plating blunts a burn unless the weapon that lit it pierces', () => {
  const units = { flame: { damage: 9, burn: 10, ticks: 2 }, thermite: { damage: 9, burn: 10, ticks: 2, pierces: true } }
  const enemies = { bulwark: { ...RULES.enemies.bulwark, armor: 7 } }
  for (const [unit, damage] of [['flame', [2, 3, 3]], ['thermite', [9, 10, 10]]]) {
    assert.deepEqual(wounds(battle({ units, enemies, ships: ['bulwark'], team: [unit] }), 200).damage, damage)
  }
})

test('a burn finishes a ship after its squad is sold, pays once and clears the wave', () => {
  const fight = battle({ units: { flame: { damage: 1, burn: 5, ticks: 9 } }, ships: ['red'], team: ['flame'] })
  const { engine, s } = fight
  run(fight, 1)
  assert.ok(engine.sell(s, 0))
  const { gold } = s
  const events = run(fight, 6000)
  assert.deepEqual(events.map(e => [e.kind, e.type, e.pad]), [['pop', 'red', 0]])
  assert.deepEqual([s.phase, s.gold, s.pops, s.charge], ['won', gold + RULES.enemies.red.gold + RULES.waveBonus, 1, 1])
})

test('a diverted shot spares the lane even with no lane ship in reach and costs one reload', () => {
  const setup = { units: { gunner: { damage: 7, interval: 0.25 }, short: { damage: 5, interval: 0.25, range: 1 } }, team: ['gunner', 'short'], enemies: { green: { ...RULES.enemies.green, hp: 5000 } } }
  const normal = run(battle(setup), 600).filter(e => e.kind === 'shot' && e.pad === 0)
  const fight = battle(setup)
  const events = run(fight, 600, (pad, { damage }, events) => pad === 1 ? events.push({ kind: 'ufo', pad, damage }) > 0 : false)
  assert.equal(events.filter(e => e.kind === 'ufo' && e.pad === 1).length, normal.length)
  assert.ok(fight.s.enemies[0].hp < 5000)
  const full = battle({ ...setup, team: ['gunner'] })
  const diverted = run(full, 600, (pad, { damage }, ev) => ev.push({ kind: 'ufo', pad, damage }) > 0)
  assert.equal(diverted.length, normal.length)
  assert.equal(full.s.enemies[0].hp, 5000)
})

test('Acid vulnerability outlives a shorter Cryo slow without being extended by continuous Cryo chill', () => {
  const boosted = Math.round(Forces.units.railgun.damage * (1 + Forces.units.acid.brittle))
  const plain = Forces.units.railgun.damage
  const afterCryo = battle({ units: Forces.units, unitStats: Forces.stats, enemies: { green: { ...RULES.enemies.green, hp: 5000 } }, team: [] })
  run(afterCryo, 90)
  probe(afterCryo, 'cryo')
  run(afterCryo, 120)
  probe(afterCryo, 'acid')
  const [ship] = afterCryo.s.enemies, start = ship.distanceAlongPath
  run(afterCryo, 18)
  assert.ok(Math.abs(ship.distanceAlongPath - start - 20 * (1 - Forces.units.cryo.slow) * (18 / 60)) < 1e-6)
  run(afterCryo, 27)
  assert.equal(probe(afterCryo, 'railgun'), boosted)
  run(afterCryo, 147)
  assert.equal(probe(afterCryo, 'railgun'), plain)

  const chilled = battle({ units: Forces.units, unitStats: Forces.stats, enemies: { green: { ...RULES.enemies.green, hp: 5000 } }, team: [] })
  run(chilled, 90)
  probe(chilled, 'acid')
  for (let i = 0; i < 4; i++) { run(chilled, 50); probe(chilled, 'cryo') }
  assert.ok(chilled.s.enemies[0].chill > 0)
  assert.equal(probe(chilled, 'railgun'), plain)
})

test('Classic Prism keeps its brittle window across chill and Glacier extends it after Prism is sold', () => {
  const s = Game.newGame('vega')
  Object.assign(s, { wave: 12, gold: 4000 })
  assert.ok(Game.start(s))
  for (let i = 0; i < 120; i++) Game.tick(s, 1 / 60)
  const [ship] = s.enemies
  ship.hp = ship.maxHp = 500
  s.enemies = [ship]
  s.queue = []
  const findPad = () => Game.sector(s).pads.findIndex(([x, y]) => Math.hypot(ship.x - x, ship.y - y) < RULES.towers.dart.range)
  const dartHit = () => {
    const pad = findPad()
    assert.ok(Game.build(s, pad, 'dart') && Game.upgrade(s, pad) && Game.upgrade(s, pad))
    const before = ship.hp
    Game.tick(s, 1 / 60)
    assert.ok(Game.sell(s, pad))
    return before - ship.hp
  }
  const boosted = Math.round(RULES.towers.dart.damage[2] * (1 + RULES.evolutions.frost.prism.brittle))
  assert.ok(Game.build(s, 0, 'frost') && Game.upgrade(s, 0) && Game.upgrade(s, 0) && Game.evolve(s, 0, 'prism'))
  Game.tick(s, 1 / 60)
  assert.ok(Game.sell(s, 0))
  for (let i = 0; i < 30; i++) Game.tick(s, 1 / 60)
  assert.equal(dartHit(), boosted)
  assert.ok(Game.build(s, 0, 'frost') && Game.upgrade(s, 0) && Game.upgrade(s, 0) && Game.evolve(s, 0, 'glacier'))
  for (let i = 0; i < 90; i++) Game.tick(s, 1 / 60)
  assert.ok(Game.sell(s, 0))
  assert.equal(dartHit(), boosted)
  while (ship.chill > 0 || findPad() < 0) Game.tick(s, 1 / 60)
  assert.equal(dartHit(), RULES.towers.dart.damage[2])
})

test('mid-wave tech grant updates cached shots in place and preserves cooldown and priority', () => {
  const campaign = Siege.create('standard', 113)
  const engine = Siege.engine('standard')
  const { pads } = engine.sector(campaign.game)
  Object.assign(campaign.game, { wave: 7, gold: 1000, lives: 20 })
  assert.ok(Siege.order(campaign, { kind: 'build', pad: 2 }) && Siege.order(campaign, { kind: 'aim', pad: 2, id: 'last' }) && Siege.order(campaign, { kind: 'start' }))
  while (campaign.game.phase === 'running' && campaign.game.towers[2].cooldown <= 0) Siege.step(campaign)
  const squad = campaign.game.towers[2], { cooldown, target } = squad
  const { range } = engine.stats(squad, campaign.game)
  const [ship] = campaign.game.enemies
  Object.assign(ship, { hp: 500, maxHp: 500, x: pads[2][0] + range + 10, y: pads[2][1] })
  campaign.game.enemies = [ship]
  assert.deepEqual(engine.aimedAt(campaign.game, 2), [])

  campaign.salvage = 1
  assert.ok(Siege.order(campaign, { kind: 'pause' }))
  while (!Siege.salvageChoices(campaign).includes('scope')) campaign.seed++
  assert.ok(Siege.order(campaign, { kind: 'tech', id: 'scope' }))
  assert.deepEqual([squad.cooldown, squad.target, engine.aimedAt(campaign.game, 2)], [cooldown, target, [ship]])
  for (const bad of ['scope', '__proto__', null]) assert.equal(engine.grant(campaign.game, bad), false)
  campaign.game.phase = 'won'
  assert.equal(engine.grant(campaign.game, 'split'), false)
})
