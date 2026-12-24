const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')

function playWave(s, swarm = false) {
  assert.ok(Game.start(s, swarm))
  const events = []
  for (let tick = 0; tick < 120 * 60; tick++) {
    events.push(...Game.tick(s, 1 / 60))
    if (s.phase !== 'running') return events
  }
  assert.fail('Wave ' + s.wave + ' never ended')
}

test('buy, upgrade and sell a tower during play', () => {
  const s = Game.newGame()
  const cost = RULES.towers.dart.cost
  assert.ok(Game.build(s, 0, 'dart'))
  assert.equal(s.gold, RULES.gold - cost)
  const preview = Game.stats(s.towers[0])
  Game.start(s)
  assert.ok(Game.upgrade(s, 0))
  assert.ok(Game.stats(s.towers[0]).damage > preview.damage)
  assert.equal(s.gold, RULES.gold - cost - preview.upgrade)
  assert.ok(Game.sell(s, 0))
  assert.equal(s.gold, RULES.gold - cost - preview.upgrade + 90)
  assert.equal(s.towers[0], null)
})

test('invalid purchases, duplicate starts, and invalid clock steps leave the game unchanged', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'dart')
  Game.start(s)
  const before = structuredClone(s)
  for (const ok of [Game.start(s), Game.build(s, 0, 'dart'), Game.build(s, -1, 'dart'),
    Game.build(s, 1, 'missing'), Game.upgrade(s, 5), Game.sell(s, 1)]) assert.equal(ok, false)
  for (const dt of [0, -1, NaN, Infinity]) assert.deepEqual(Game.tick(s, dt), [])
  assert.deepEqual(s, before)
  s.gold = RULES.towers.storm.cost - 1
  assert.equal(Game.build(s, 9, 'storm'), false)
})

test('a ship destroyed by the first tower cannot draw a second shot', () => {
  const s = Game.newGame()
  Game.start(s)
  for (let i = 0; i < 115; i++) Game.tick(s, 1 / 60)
  Game.build(s, 0, 'cannon')
  Game.build(s, 1, 'dart')
  const shots = Game.tick(s, 1 / 60)
  assert.equal(s.pops, 2)
  assert.deepEqual(shots.filter(e => e.kind === 'shot').map(e => e.pad), [0])
  assert.deepEqual(shots.filter(e => e.kind === 'pop').map(e => e.pad), [0, 0])
})

test('undefended ships drain shields and a loss ends the game', () => {
  const s = Game.newGame()
  assert.equal(playWave(s).filter(e => e.kind === 'leak').length, 12)
  assert.equal(s.lives, 8)
  playWave(s)
  assert.deepEqual([s.lives, s.phase], [0, 'lost'])
  const before = structuredClone(s)
  assert.deepEqual([Game.start(s), Game.build(s, 2, 'dart'), Game.tick(s, 1 / 60)], [false, false, []])
  assert.deepEqual(s, before)
})

test('orbital strike carries charge and hits three ships around a bend once', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'cannon')
  playWave(s)
  assert.equal(s.charge, RULES.strike.charge)
  assert.deepEqual(Game.strike(s), [])
  Game.sell(s, 0)
  Game.start(s)
  for (let i = 0; i < 200; i++) Game.tick(s, 1 / 60)
  const before = s.gold
  const aimed = Game.strikeTargets(s)
  assert.equal(Game.strikeCount(s), aimed.length)
  const events = Game.strike(s)
  assert.deepEqual([aimed.length, events[0].kind, s.waveBest, s.charge], [3, 'strike', 3, 0])
  assert.equal(s.gold, before + 3 * RULES.enemies.red.gold)
  assert.deepEqual(Game.strike(s), [])
})

test('manually aimed strikes hit chosen targets and a miss keeps the charge', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'cannon')
  playWave(s)
  Game.sell(s, 0)
  Game.start(s)
  for (let tick = 0; tick < 300; tick++) Game.tick(s, 1 / 60)
  const before = structuredClone(s)
  for (const point of [{x:10, y:570}, {x:-1, y:135}, {x:0, y:NaN}]) {
    assert.equal(Game.strikeCount(s, point), 0)
    assert.deepEqual(Game.strike(s, point), [])
  }
  assert.deepEqual(s, before)
  const aim = {x:80, y:135}, leader = s.enemies[0]
  const number = Game.strikeTargets(s, aim).length
  assert.ok(number >= 2)
  const hit = Game.strike(s, aim)
  assert.deepEqual([hit[0].x, hit[0].y, hit.filter(e => e.kind === 'pop').length, s.charge], [aim.x, aim.y, number, 0])
  assert.ok(s.enemies.includes(leader))
})

test('endless mode is a choice after victory and strengthens each new fleet', () => {
  const s = Game.newGame()
  assert.equal(Game.continueEndless(s), false)
  Game.build(s, 0, 'cannon')
  s.wave = RULES.waves.length
  s.phase = 'won'
  assert.ok(Game.continueEndless(s))
  assert.deepEqual([s.phase, Game.continueEndless(s)], ['ready', false])
  assert.ok(Game.start(s))
  Game.tick(s, 1/60)
  assert.equal(s.wave, RULES.waves.length + 1)
  assert.ok(s.enemies[0].hp > RULES.enemies[s.enemies[0].type].hp)
  assert.deepEqual(Game.wavePlan(s.wave + 4), Game.wavePlan(s.wave))
})

test('swarming rewards a well placed cannon only for a perfect five', () => {
  function run(swarm) {
    const s = Game.newGame()
    Game.build(s, 2, 'cannon')
    const events = playWave(s, swarm)
    assert.equal(events.filter(e => e.kind === 'combo')[0].count, s.waveBest)
    return s
  }
  const normal = run(false), packed = run(true)
  assert.deepEqual([normal.waveBest, packed.waveBest, packed.gold], [3, 5, normal.gold + RULES.swarm.bonus])
  const nearMiss = Game.newGame()
  Game.build(nearMiss, 0, 'cannon')
  playWave(nearMiss, true)
  assert.deepEqual([nearMiss.waveBest, nearMiss.gold], [4, normal.gold])
  assert.ok(Game.start(packed))
  assert.deepEqual([packed.swarm, packed.waveBest, packed.bestShot], [false, 0, 5])
})

test('alien tech is earned in order, boosts weapons, and rejects invalid claims', () => {
  const s = Game.newGame()
  assert.equal(Game.discover(s, 'split'), false)
  s.wave = 6
  assert.deepEqual(Game.offer(s).choices, ['split', 'winter', 'battery'])
  const live = structuredClone(s)
  assert.ok(Game.start(live))
  assert.deepEqual([Game.offer(live), Game.discover(live, 'split')], [null, false])
  const before = structuredClone(s)
  for (const id of ['repair', '__proto__', null]) assert.equal(Game.discover(s, id), false)
  assert.deepEqual(s, before)
  assert.ok(Game.discover(s, 'battery'))
  assert.ok(Game.discover(s, 'nova'))
  assert.equal(Game.offer(s), null)
  assert.deepEqual(s.weapon, { charge: 8, damage: 88, radius: 165 })
  assert.deepEqual(Game.newGame().weapon, RULES.strike)
})

test('repair bots cannot cover up a leak for the Swarm bonus', () => {
  const s = Game.newGame()
  s.wave = 6
  s.lives = 17
  Game.discover(s, 'winter')
  assert.ok(Game.discover(s, 'repair'))
  assert.equal(s.lives, 19)
  Game.start(s, true)
  s.waveBest = RULES.swarm.target
  s.queue = []
  s.enemies.push({type:'red', hp:1, chill:0, distanceAlongPath:1715})
  Game.tick(s, 1 / 60)
  assert.deepEqual([s.lives, Game.swarmBonus(s), s.gold], [20, 0, RULES.gold + RULES.waveBonus])
})

test('a frost shell primes a Gunship for Shatter and Pierce', () => {
  function damage(second, third) {
    const s = Game.newGame()
    s.wave = 10
    for (const id of ['winter', second, third]) Game.discover(s, id)
    Game.start(s)
    for (let i = 0; i < 156; i++) Game.tick(s, 1/60)
    const ship = s.enemies[0]
    Game.build(s, 0, 'cannon')
    Game.build(s, 1, 'dart')
    Game.tick(s, 1/60)
    assert.ok(ship.chill > 0)
    return ship.maxHp - ship.hp
  }
  assert.deepEqual([damage('repair', 'drive'), damage('shatter', 'drive'), damage('shatter', 'pierce')], [8, 9, 11])
})

test('overdrive speeds up real shots then expires while scope extends range', () => {
  function battle(last) {
    const s = Game.newGame()
    s.wave = 9
    for (const id of ['battery', 'shatter', last]) assert.ok(Game.discover(s, id))
    Game.build(s, 0, 'dart')
    const range = Game.stats(s.towers[0], s).range
    Game.start(s)
    s.charge = s.weapon.charge
    for (let i = 0; i < 235; i++) Game.tick(s, 1/60)
    assert.ok(Game.strike(s).length)
    let shots = 0
    for (let i = 0; i < 250; i++) shots += Game.tick(s, 1/60).filter(e => e.kind === 'shot').length
    assert.equal(s.boost, 0)
    return { shots, range }
  }
  const drive = battle('drive'), scope = battle('scope')
  assert.ok(drive.shots > scope.shots)
  assert.equal(scope.range - drive.range, RULES.tech.scope.extraRange)
})

test('the boss raises one breakable barrier at half health and supplies a rescue strike', () => {
  const s = Game.newGame()
  s.wave = 11
  s.gold = 1800
  for (const [i, type] of ['dart','dart','cannon','frost','dart','frost','cannon','dart','dart','storm'].entries()) {
    Game.build(s, i, type)
    Game.upgrade(s, i)
  }
  Game.start(s)
  let shields = 0
  for (let i = 0; i < 6000 && s.phase === 'running'; i++) {
    const events = Game.tick(s, 1/60)
    if (!events.some(e => e.kind === 'barrier')) continue
    shields++
    const boss = s.enemies.find(e => e.type === 'boss')
    assert.ok(boss.barrier > 0 && boss.hp <= boss.maxHp / 2 && s.charge === s.weapon.charge)
    const before = boss.hp
    const strike = Game.strike(s, { x: boss.x, y: boss.y })
    assert.ok(strike.some(e => e.kind === 'break') && boss.barrier === 0 && boss.hp < before)
  }
  assert.equal(shields, 1)
})
