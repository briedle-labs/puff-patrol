const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const Progress = require('./progress.js')
const RULES = require('./rules.js')

test('endless fleets scale the matching wave on the same map', () => {
  function firstShip(key,wave) {
    const s = Game.newGame(key)
    s.wave = wave-1
    Game.start(s)
    Game.tick(s,1/60)
    return s.enemies[0]
  }
  for (const key of Object.keys(RULES.sectors)) {
    for (let wave=27; wave<=30; wave++) {
      const first = firstShip(key,wave)
      const next = firstShip(key,wave+4)
      assert.equal(first.type,next.type)
      const multiplier = 1 + (wave-26)*RULES.endless.extraHealth
      assert.ok(Math.abs(next.maxHp - first.maxHp * multiplier) < 2)
    }
  }
})

test('each map has thirty waves, three boss battles and an endless finale', () => {
  assert.equal(RULES.waves.length, 30)
  for (const key of Object.keys(RULES.sectors)) {
    const bosses = []
    for (let wave = 1; wave <= 30; wave++) {
      const groups = Game.wavePlan(wave, key)
      assert.ok(groups.length)
      for (const group of groups) {
        assert.ok(Number.isInteger(group.count) && group.count > 0 && group.gap > 0)
        assert.ok(RULES.enemies[group.type])
        if (RULES.enemies[group.type].barrier) bosses.push([wave, group.type, group.count])
      }
    }
    assert.deepEqual(bosses, [[12,'boss',1],[20,'regent',1],[30,'titan',1]])
    assert.deepEqual(Game.wavePlan(31, key), Game.wavePlan(27, key))
  }
})

function veteran(type) {
  const s = Game.newGame()
  s.gold = 1100
  Game.build(s, 0, type)
  Game.upgrade(s, 0)
  Game.upgrade(s, 0)
  return s
}

test('each tower has two distinct evolutions and can master either after the second boss', () => {
  for (const type of Object.keys(RULES.towers)) {
    const paths = Object.keys(RULES.evolutions[type])
    assert.equal(paths.length, 2)
    const choices = []
    for (const path of paths) {
      const s = veteran(type)
      s.wave = 12
      const cost = RULES.upgrades.evolveCost
      const before = s.gold
      assert.equal(Game.evolve(s,0,path), true)
      const evolved = Game.stats(s.towers[0], s)
      choices.push(evolved.name)
      assert.equal(s.gold, before - cost)
      assert.equal(s.towers[0].level, 4)
      assert.equal(Game.evolve(s,0,path), false)
      assert.equal(Game.upgrade(s,0), false)
      assert.equal(evolved.upgrade, null)
      s.wave = 20
      assert.ok(Game.upgrade(s,0))
      assert.equal(Game.upgrade(s,0), false)
      assert.equal(s.towers[0].level, 5)
      const mastered = Game.stats(s.towers[0], s)
      assert.ok(mastered.damage > evolved.damage)
      assert.deepEqual(Progress.restore(Progress.snapshot(s)).towers, s.towers)
      assert.equal(s.gold, before - cost - RULES.upgrades.masterCost)
      const invested = 1100 - s.gold
      assert.ok(Game.sell(s,0))
      assert.equal(s.gold, 1100 - invested + Math.floor(.75 * invested))
    }
    assert.notEqual(...choices)
  }
})

test('evolutions require the boss clear, a matching path, enough credits and a level 3 tower', () => {
  const s = veteran('dart')
  function reject(path) {
    const before = structuredClone(s)
    assert.equal(Game.evolve(s,0,path), false)
    assert.deepEqual(s, before)
  }
  s.wave = 11
  reject('rail')
  Game.start(s)
  reject('rail')
  s.phase = 'ready'
  for (const key of ['toString','__proto__','siege',null,['rail']]) reject(key)
  s.gold = RULES.upgrades.evolveCost - 1
  reject('rail')
  s.gold++
  s.towers[0].level = 2
  reject('rail')
  s.towers[0].level = 3
  assert.equal(Game.evolve(s,0,'rail'),true)
  assert.equal(s.gold,0)
  const saved = Progress.snapshot(s)
  for (const tower of [['dart',4,'siege'],['dart',3,'rail'],['dart',5,'rail'],['dart',4,'__proto__']]) {
    saved.towers[0] = tower
    assert.equal(Progress.restore(saved),null)
  }
  const blitz = Game.blitz(120000)
  Game.build(blitz,0,'dart')
  Game.upgrade(blitz,0)
  Game.upgrade(blitz,0)
  assert.equal(Game.evolve(blitz,0,'rail'), false)
})

test('the first Cannon is forgiving, but leaving it alone loses before the second tech pick', () => {
  for (let pad = 0; pad < 10; pad++) {
    const s = Game.newGame()
    Game.build(s,pad,'cannon')
    while (s.wave < 6 && Game.start(s)) {
      for (let i=0; i<5400 && s.phase === 'running'; i++) Game.tick(s,1/60)
      if (s.wave === 1) assert.equal(s.lives,RULES.lives)
    }
    assert.equal(s.phase,'lost')
    assert.ok(s.wave <= 5)
  }
})

// Small custom fleets exercise the same rules as a player's edit to rules.js.
function testFleet(wave, ...types) {
  const s = Game.newGame()
  s.wave = wave - 1
  const saved = RULES.waves[wave-1]
  try {
    RULES.waves[wave-1] = types.map(type => ({type, count:1, gap:.3}))
    assert.ok(Game.start(s))
  } finally { RULES.waves[wave-1] = saved }
  return s
}

function advance(s, frames) {
  const events=[]
  for (let i=0; i<frames; i++) events.push(...Game.tick(s,1/60))
  return events
}

test('the same Pulse uses each new damage value when upgraded during a wave', () => {
  const s = testFleet(21,'titan')
  s.gold = 2000
  assert.ok(Game.build(s,0,'dart'))
  for (let level = 1; level <= 5; level++) {
    if (level === 4) assert.ok(Game.evolve(s,0,'rail'))
    else if (level > 1) assert.ok(Game.upgrade(s,0))
    const damage = Game.stats(s.towers[0],s).damage
    const hp = s.enemies[0]?.hp
    let fired = false
    for (let frame = 0; frame < 120 && !fired; frame++) {
      fired = Game.tick(s,1/60).some(e => e.kind === 'shot')
    }
    assert.ok(fired)
    const ship = s.enemies[0]
    assert.equal((hp ?? ship.maxHp) - ship.hp,damage)
  }
})

test('a tower kept between waves picks up the newly chosen technology', () => {
  const s = testFleet(3,'red')
  assert.ok(Game.build(s,0,'dart'))
  advance(s,180)
  assert.equal(s.phase,'ready')
  assert.ok(Game.discover(s,'split'))
  assert.ok(Game.start(s))
  for (let i = 0; i < 180; i++) {
    const shots = Game.tick(s,1/60).filter(e => e.kind === 'shot')
    if (shots.length === 2) {
      assert.notEqual(shots[0].x,shots[1].x)
      return
    }
  }
  assert.fail('A Pulse with Forked lightning should hit two Scouts in one shot')
})

test('strikes gain power on the wave after each boss and ignore plating', () => {
  for (const [wave, power] of [[12,48],[13,120],[20,120],[21,288]]) {
    const s = testFleet(wave,'bulwark')
    advance(s,90)
    s.charge = s.weapon.charge
    const ship = s.enemies[0]
    const before = ship.hp
    assert.equal(Game.strikePower(s), power)
    assert.ok(Game.strike(s).length)
    assert.equal(before - ship.hp,power)
    assert.equal(s.charge,0)
  }
  const blitz = Game.blitz(120000)
  assert.equal(Game.strikePower(blitz),RULES.strike.damage)
})

test('Menders heal damaged allies in range but cannot keep each other alive', () => {
  const s = testFleet(16,'bulwark','mender','mender')
  advance(s,96)
  const ship = s.enemies.find(e => e.type === 'bulwark')
  const [first,second] = s.enemies.filter(e => e.type === 'mender')
  assert.equal(first.type,'mender')
  assert.equal(second.type,'mender')
  s.charge = s.weapon.charge
  Game.strike(s)
  const hp = ship.hp, menderHp = first.hp
  assert.ok(hp < ship.maxHp)
  assert.ok(menderHp < first.maxHp)
  const events = advance(s,65)
  assert.ok(events.some(e => e.kind === 'heal'))
  assert.ok(ship.hp > hp && ship.hp <= ship.maxHp)
  assert.equal(first.hp,menderHp)
})

test('Blink telegraphs its jump before crossing part of the map exactly once', () => {
  const s = testFleet(17,'blink')
  let count = 0
  for (let tick=0; tick<2200 && s.phase === 'running'; tick++) {
    const ship = s.enemies[0], before = ship?.remaining, warning = ship?.warp
    const events = Game.tick(s,1/60)
    if (events.some(e=>e.kind==='warp')) {
      count++
      assert.ok(warning > 0)
      assert.ok(before - ship.remaining >= RULES.enemies.blink.jump)
    }
  }
  assert.equal(count,1)
  assert.equal(s.waveDamage,RULES.enemies.blink.lives)
})

test('a Reaver starts to sprint when its hull drops below half strength', () => {
  const s = testFleet(21,'reaver')
  advance(s,90)
  const ship = s.enemies[0]
  const start = ship.remaining
  advance(s,30)
  const first = start - ship.remaining
  while (ship.hp > ship.maxHp / 2) {
    s.charge = s.weapon.charge
    assert.ok(Game.strike(s).length)
  }
  assert.ok(ship.hp>0)
  const hurt = ship.remaining
  advance(s,30)
  assert.ok(hurt - ship.remaining > first * 1.5)
})

test('armor turns weak shots into chip damage, while Railgun can pierce it', () => {
  function fire(path) {
    const s = testFleet(21,'bulwark','bulwark','bulwark','bulwark')
    advance(s,120)
    s.gold = 600
    Game.build(s,0,'dart')
    Game.upgrade(s,0)
    Game.upgrade(s,0)
    if (path) Game.evolve(s,0,path)
    advance(s,1)
    return s.enemies.map(e => e.maxHp - e.hp)
  }
  assert.deepEqual(fire(),[1,0,0,0])
  assert.deepEqual(fire('volley'),[2,2,2,0])
  assert.deepEqual(fire('rail'),[44,0,0,0])
})

test('the Regent summons visible escorts that warn before they jump, even past mid-route', () => {
  const s = testFleet(20,'regent')
  advance(s,900)
  const regent = s.enemies[0]
  const before = s.waveTotal
  for (let n=0; !regent.barrier && n<100; n++) {
    s.charge = s.weapon.charge
    Game.strike(s,regent)
  }
  assert.ok(regent.barrier>0)
  const escorts = s.enemies.filter(e => e.type === 'blink')
  assert.equal(escorts.length, RULES.enemies.regent.count)
  assert.equal(s.waveTotal, before + escorts.length)
  assert.ok(escorts.every(e => e.remaining >= regent.remaining))
  assert.equal(s.charge,s.weapon.charge)
  assert.ok(Game.strike(s).some(e => e.kind === 'break'))
  advance(s,48)
  assert.ok(escorts.every(e => e.warp > 0))
  assert.equal(advance(s,60).filter(e => e.kind === 'warp').length, escorts.length)
})
