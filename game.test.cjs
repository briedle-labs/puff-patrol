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

test('invalid purchases and duplicate starts leave the game unchanged', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'dart')
  Game.start(s)
  const before = structuredClone(s)
  assert.equal(Game.start(s), false)
  assert.equal(Game.build(s, 0, 'dart'), false)
  assert.equal(Game.build(s, -1, 'dart'), false)
  assert.equal(Game.build(s, 1, 'missing'), false)
  assert.equal(Game.upgrade(s, 5), false)
  assert.equal(Game.sell(s, 1), false)
  assert.deepEqual(s, before)
  for (let pad = 1; pad < s.towers.length && s.gold >= RULES.towers.dart.cost; pad++) {
    Game.build(s, pad, 'dart')
  }
  const gold = s.gold
  assert.equal(Game.build(s, 9, 'storm'), false)
  assert.equal(s.gold, gold)
})

test('an invalid or stopped clock cannot spawn ships or corrupt the run', () => {
  const s = Game.newGame()
  Game.start(s)
  const before = structuredClone(s)
  for (const dt of [0, -1, NaN, Infinity, undefined]) {
    assert.deepEqual(Game.tick(s, dt), [])
    assert.deepEqual(s, before)
  }
})

test('a ship destroyed by the first tower cannot draw a second shot', () => {
  const s = Game.newGame()
  Game.start(s)
  for (let i = 0; i < 115; i++) Game.tick(s, 1 / 60)
  assert.ok(s.enemies[0].x > 145 && s.enemies[1].x < 120)
  Game.build(s, 0, 'cannon')
  Game.build(s, 1, 'dart')
  const shots = Game.tick(s, 1 / 60)
  assert.equal(s.pops, 2)
  assert.deepEqual(shots.filter(e => e.kind === 'shot').map(e => e.pad), [0])
  assert.deepEqual(shots.filter(e => e.kind === 'pop').map(e => e.pad), [0, 0])
})

test('one cannon blast takes out a group after it comes into view', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'cannon')
  const events = playWave(s)
  assert.ok(events.every(event => event.x >= 39))
  assert.ok(events.filter(e => e.kind === 'shot').length < s.pops)
  assert.equal(s.gold, RULES.gold - RULES.towers.cannon.cost + s.pops * RULES.enemies.red.gold + RULES.waveBonus)
})

test('Tesla jumps between ships and Cryo slows the leader', () => {
  const storm = Game.newGame()
  Game.build(storm, 0, 'storm')
  assert.ok(playWave(storm).some(e => e.kind === 'shot' && e.from && e.from.x !== e.x))
  function progress(type) {
    const s = Game.newGame()
    if (type) Game.build(s, 0, type)
    Game.start(s)
    for (let i = 0; i < 75; i++) Game.tick(s, 1 / 60)
    return s.enemies[0].x
  }
  assert.ok(progress('frost') < progress())
})

test('a mixed team with no tech or strikes can beat the Mothership and keep playing', () => {
  const s = Game.newGame()
  const team = [[0, 'dart'], [2, 'cannon'], [5, 'frost'], [8, 'storm'], [1, 'dart'], [6, 'cannon'], [4, 'frost']]
  const plan = [...team, ...team, ...team, [3, 'frost'], [3, 'frost'], [3, 'frost']]
  let finale
  while (s.phase === 'ready' && s.wave < 12) {
    while (plan.length) {
      const [pad, type] = plan[0]
      const paid = s.towers[pad] ? Game.upgrade(s, pad) : Game.build(s, pad, type)
      if (!paid) break
      plan.shift()
    }
    finale = playWave(s)
  }
  assert.equal(s.phase, 'ready')
  assert.equal(s.wave, 12)
  assert.ok(finale.some(e => e.kind === 'pop' && e.type === 'boss'))
  assert.ok(finale.some(e => e.kind === 'break'))
  assert.equal(Game.stats(s.towers[0]).upgrade, null)
  assert.equal(Game.start(s), true)
  assert.equal(s.wave, 13)
})

test('undefended ships drain shields and a loss ends the game', () => {
  const s = Game.newGame()
  const leaks = playWave(s).filter(e => e.kind === 'leak')
  assert.equal(leaks.length, 12)
  assert.equal(s.lives, 8)
  playWave(s)
  assert.equal(s.lives, 0)
  assert.equal(s.phase, 'lost')
  const before = structuredClone(s)
  assert.equal(Game.start(s), false)
  assert.equal(Game.build(s, 2, 'dart'), false)
  assert.deepEqual(Game.tick(s, 1 / 60), [])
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
  assert.deepEqual(Game.strike(s), [])
  for (let i = 0; i < 200; i++) Game.tick(s, 1 / 60)
  const before = s.gold
  const aimed = Game.strikeTargets(s)
  assert.equal(Game.strikeCount(s),aimed.length)
  const events = Game.strike(s)
  assert.equal(aimed.length, 3)
  assert.equal(events[0].kind, 'strike')
  assert.equal(s.waveBest, 3)
  assert.equal(events.filter(e => e.kind === 'pop').length, 3)
  assert.equal(s.gold, before + 3 * RULES.enemies.red.gold)
  assert.equal(s.charge, 0)
  assert.deepEqual(Game.strike(s), [])
  assert.ok(s.enemies.every(e => e.hp > 0))
  assert.ok(s.enemies.length > 0)
})

test('a strike can rescue the base but a lone tower cannot win using strikes', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'dart')
  let fired = 0
  while (Game.start(s)) {
    for (let i=0; i<7200 && s.phase==='running'; i++) {
      Game.tick(s, 1/60)
      if (s.enemies.some(e => e.x > 710) && Game.strike(s).length) fired++
    }
  }
  assert.ok(fired > 0)
  assert.equal(s.phase, 'lost')
})

test('endless mode is a choice after victory and strengthens each new fleet', () => {
  const s = Game.newGame()
  assert.equal(Game.continueEndless(s), false)
  Game.build(s, 0, 'cannon')
  s.wave = RULES.waves.length
  s.phase = 'won'
  const before = structuredClone(s)
  assert.ok(Game.continueEndless(s))
  assert.equal(s.phase, 'ready')
  assert.equal(s.gold, before.gold)
  assert.equal(s.lives, before.lives)
  assert.equal(s.wave, before.wave)
  assert.deepEqual(s.towers, before.towers)
  assert.equal(Game.continueEndless(s), false)
  assert.ok(Game.start(s))
  Game.tick(s, 1/60)
  assert.equal(s.wave, RULES.waves.length + 1)
  const first = s.enemies[0]
  assert.ok(first.hp > RULES.enemies[first.type].hp)
  const nextBoss = Game.wavePlan(s.wave + 3)
  assert.ok(nextBoss.some(g => g.type === 'titan'))
  assert.deepEqual(Game.wavePlan(s.wave+4), Game.wavePlan(s.wave))
})

test('swarming rewards a well placed cannon only for a perfect five', () => {
  function run(swarm) {
    const s = Game.newGame()
    Game.build(s, 2, 'cannon')
    const events = playWave(s, swarm)
    assert.equal(s.lives, 20)
    assert.equal(s.pops, 12)
    assert.equal(events.filter(e => e.kind === 'combo').at(0).count, s.waveBest)
    return s
  }
  const normal = run(false)
  const packed = run(true)
  assert.equal(normal.waveBest, 3)
  assert.equal(packed.waveBest, 5)
  assert.equal(packed.gold, normal.gold + RULES.swarm.bonus)
  const nearMiss = Game.newGame()
  Game.build(nearMiss, 0, 'cannon')
  playWave(nearMiss, true)
  assert.equal(nearMiss.waveBest, 4)
  assert.equal(nearMiss.gold, normal.gold)
  assert.ok(Game.start(packed))
  assert.equal(packed.swarm, false)
  assert.equal(packed.waveBest, 0)
  assert.equal(packed.bestShot, 5)
})

test('the same pulse tower stays perfect normally but leaks against a swarm', () => {
  for (const swarm of [false, true]) {
    const s = Game.newGame()
    Game.build(s, 0, 'dart')
    playWave(s, swarm)
    assert.equal(s.lives, swarm ? 14 : 20)
    assert.equal(s.bestShot, 1)
  }
})

test('a swarm with a shield leak forfeits the bonus even after a big hit', () => {
  const s = Game.newGame()
  Game.build(s, 2, 'cannon')
  Game.start(s, true)
  while (s.waveBest < 5 && s.phase === 'running') Game.tick(s, 1 / 60)
  assert.equal(s.waveBest, 5)
  Game.sell(s, 2)
  const gold = s.gold
  while (s.phase === 'running') Game.tick(s, 1 / 60)
  assert.ok(s.lives < RULES.lives)
  assert.equal(s.waveDamage, RULES.lives - s.lives)
  assert.equal(s.gold, gold + RULES.waveBonus)
})

test('alien tech is earned in order, costs nothing and lasts for the run', () => {
  const s = Game.newGame()
  assert.equal(Game.discover(s, 'split'), false)
  Game.build(s, 2, 'cannon')
  Game.build(s, 0, 'dart')
  for (let wave = 1; wave <= 3; wave++) {
    assert.equal(Game.offer(s), null)
    playWave(s)
  }
  assert.deepEqual(Game.offer(s).choices, ['split', 'winter', 'battery'])
  const before = structuredClone(s)
  for (const id of ['repair', 'bad', null, '__proto__']) assert.equal(Game.discover(s, id), false)
  assert.deepEqual(s, before)
  assert.ok(Game.discover(s, 'split'))
  assert.equal(Game.offer(s), null)
  assert.equal(Game.discover(s, 'winter'), false)
  assert.deepEqual(s.tech, ['split'])
  assert.equal(s.gold, before.gold)
  assert.equal(Game.stats({ type: 'storm', level: 1 }, s).chain, 6)
  assert.equal(Game.stats({ type: 'storm', level: 1 }, Game.newGame()).chain, 4)
  playWave(s)
  assert.deepEqual(s.tech, ['split'])
})

test('delayed tech can be claimed between waves but never during battle', () => {
  const s = Game.newGame()
  s.wave = 6
  const waiting = structuredClone(s)
  Game.start(waiting)
  assert.equal(Game.offer(waiting), null)
  assert.equal(Game.discover(waiting, 'split'), false)
  assert.ok(Game.discover(s, 'battery'))
  assert.ok(Game.discover(s, 'nova'))
  assert.equal(Game.offer(s), null)
  assert.deepEqual(s.weapon, {charge: 8, damage: 88, radius: 165})
  assert.deepEqual(Game.newGame().weapon, RULES.strike)
})

test('manually aimed strikes can hit the back of the fleet and a miss keeps the charge', () => {
  const s = Game.newGame()
  Game.build(s, 0, 'cannon')
  playWave(s)
  Game.sell(s, 0)
  Game.start(s)
  for (let tick = 0; tick < 300; tick++) Game.tick(s, 1 / 60)
  const before = structuredClone(s)
  for (const point of [{x:10, y:570}, {x:-1, y:135}, {x:0, y:NaN}]) {
    assert.equal(Game.strikeCount(s,point),0)
    assert.deepEqual(Game.strike(s, point), [])
    assert.deepEqual(s, before)
  }
  const aim = {x:80, y:135}
  const leader = s.enemies[0]
  const number = Game.strikeTargets(s, aim).length
  assert.equal(Game.strikeCount(s,aim),number)
  assert.ok(number >= 2)
  const hit = Game.strike(s, aim)
  assert.equal(hit[0].x, aim.x)
  assert.equal(hit[0].y, aim.y)
  assert.equal(hit.filter(e => e.kind === 'pop').length, number)
  assert.ok(s.enemies.includes(leader))
  assert.equal(s.charge, 0)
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
  assert.equal(s.lives, 20)
  assert.equal(Game.swarmBonus(s), 0)
  assert.equal(s.gold, RULES.gold + RULES.waveBonus)
})

test('forked Pulse hits two different ships and Frost shells can chill a crowd', () => {
  for (const [tower, id] of [['dart', 'split'], ['frost', 'winter']]) {
    const s = Game.newGame()
    s.wave = 3
    Game.discover(s, id)
    Game.start(s)
    for (let i = 0; i < 245; i++) Game.tick(s, 1/60)
    Game.build(s, 2, tower)
    const shots = Game.tick(s, 1/60).filter(e => e.kind === 'shot')
    if (tower === 'dart') {
      assert.equal(shots.length, 2)
      assert.notEqual(shots[0].y, shots[1].y)
      assert.equal(s.enemies.filter(e => e.hp < e.maxHp).length, 2)
    } else {
      assert.equal(shots.length, 1)
      assert.ok(s.enemies.filter(e => e.chill > 0).length > 1)
      assert.equal(s.enemies.filter(e => e.hp < e.maxHp).length, 1)
    }
  }
})

test('a battery recharges earlier, but a strike never charges the next one', () => {
  const s = Game.newGame()
  s.wave = 3
  Game.discover(s, 'battery')
  Game.build(s, 2, 'cannon')
  Game.start(s)
  for (let i = 0; i < 600 && !Game.strikeTarget(s); i++) Game.tick(s, 1/60)
  assert.ok(s.pops >= 8 && s.pops < 12)
  assert.equal(s.charge, 8)
  const before = s.pops
  assert.ok(Game.strike(s).length)
  assert.ok(s.pops > before)
  assert.equal(s.charge, 0)
})

test('a frost shell primes a Gunship for the next tower and stacks with armor damage', () => {
  function damage(second, third) {
    const s = Game.newGame()
    s.wave = 10
    for (const id of ['winter', second, third]) Game.discover(s, id)
    Game.start(s)
    for (let i = 0; i < 156; i++) Game.tick(s, 1/60)
    const ship = s.enemies[0]
    assert.equal(ship.type, 'green')
    Game.build(s, 0, 'cannon')
    Game.build(s, 1, 'dart')
    Game.tick(s, 1/60)
    assert.ok(ship.chill > 0)
    return ship.maxHp - ship.hp
  }
  assert.equal(damage('repair', 'drive'), 8)
  assert.equal(damage('shatter', 'drive'), 9)
  assert.equal(damage('shatter', 'pierce'), 11)
})

test('overdrive speeds up real shots then expires, while scope extends the preview range', () => {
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
    for (let i = 0; i < 250; i++) {
      shots += Game.tick(s, 1/60).filter(e => e.kind === 'shot').length
    }
    assert.equal(s.boost, 0)
    return { shots, range }
  }
  const drive = battle('drive')
  const scope = battle('scope')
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
    assert.ok(boss.barrier > 0 && boss.hp <= boss.maxHp / 2)
    assert.equal(s.charge, s.weapon.charge)
    const before = boss.hp
    const strike = Game.strike(s, { x: boss.x, y: boss.y })
    assert.ok(strike.some(e => e.kind === 'break'))
    assert.equal(boss.barrier, 0)
    assert.ok(boss.hp < before)
  }
  assert.equal(shields, 1)
})
