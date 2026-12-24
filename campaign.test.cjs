const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const Progress = require('./progress.js')
const RULES = require('./rules.js')

function veteran(type) {
  const s = Game.newGame()
  s.gold = 1100
  Game.build(s, 0, type)
  Game.upgrade(s, 0)
  Game.upgrade(s, 0)
  return s
}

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

test('towers evolve along distinct paths after wave 12 and master at wave 20', () => {
  for (const type of ['dart', 'cannon']) {
    const choices = []
    for (const path of Object.keys(RULES.evolutions[type])) {
      const s = veteran(type)
      s.wave = 12
      const before = s.gold
      assert.equal(Game.evolve(s,0,path), true)
      const evolved = Game.stats(s.towers[0], s)
      choices.push(evolved.name)
      assert.deepEqual([s.towers[0].level, Game.evolve(s,0,path), Game.upgrade(s,0)], [4, false, false])
      s.wave = 20
      assert.deepEqual([Game.upgrade(s,0), Game.upgrade(s,0), s.towers[0].level], [true, false, 5])
      assert.ok(Game.stats(s.towers[0], s).damage > evolved.damage)
      assert.deepEqual(Progress.restore(Progress.snapshot(s)).towers, s.towers)
      const invested = 1100 - s.gold
      assert.ok(Game.sell(s,0))
      assert.equal(s.gold, 1100 - invested + Math.floor(.75 * invested))
    }
    assert.notEqual(...choices)
  }
  const live = testFleet(21, 'bulwark')
  live.gold = 1000
  Game.build(live, 0, 'dart')
  advance(live, 120)
  const [ship] = live.enemies
  const hit = () => {
    const before = ship.hp
    while (ship.hp === before) Game.tick(live, 1 / 60)
    return before - ship.hp
  }
  const first = hit()
  assert.ok(Game.upgrade(live, 0) && Game.upgrade(live, 0) && Game.evolve(live, 0, 'rail'))
  assert.ok(hit() > first * 10)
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
  for (const key of ['__proto__','siege',null]) reject(key)
  s.gold = RULES.upgrades.evolveCost - 1
  reject('rail')
  s.gold++
  s.towers[0].level = 2
  reject('rail')
  s.towers[0].level = 3
  assert.equal(Game.evolve(s,0,'rail'),true)
  const saved = Progress.snapshot(s)
  for (const tower of [['dart',4,'siege'],['dart',3,'rail'],['dart',5,'rail']]) {
    saved.towers[0] = tower
    assert.equal(Progress.restore(saved),null)
  }
  const blitz = Game.blitz(120000)
  Game.build(blitz,0,'dart')
  Game.upgrade(blitz,0)
  Game.upgrade(blitz,0)
  assert.equal(Game.evolve(blitz,0,'rail'), false)
})

test('strikes gain power on the wave after each boss and ignore plating', () => {
  for (const [wave, power] of [[12,48],[13,120],[20,120],[21,288]]) {
    const s = testFleet(wave,'bulwark')
    advance(s,90)
    s.charge = s.weapon.charge
    const ship = s.enemies[0], before = ship.hp
    assert.equal(Game.strikePower(s), power)
    assert.ok(Game.strike(s).length)
    assert.equal(before - ship.hp, power)
  }
  assert.equal(Game.strikePower(Game.blitz(120000)), RULES.strike.damage)
})

test('Menders heal damaged allies in range but cannot keep each other alive', () => {
  const s = testFleet(16,'bulwark','mender','mender')
  advance(s,96)
  const ship = s.enemies.find(e => e.type === 'bulwark')
  const first = s.enemies.find(e => e.type === 'mender')
  s.charge = s.weapon.charge
  Game.strike(s)
  const hp = ship.hp, menderHp = first.hp
  assert.ok(advance(s,65).some(e => e.kind === 'heal'))
  assert.ok(ship.hp > hp && ship.hp <= ship.maxHp)
  assert.equal(first.hp, menderHp)
})

test('a Reaver starts to sprint when its hull drops below half strength', () => {
  const s = testFleet(21,'reaver')
  advance(s,90)
  const ship = s.enemies[0], start = ship.remaining
  advance(s,30)
  const first = start - ship.remaining
  while (ship.hp > ship.maxHp / 2) {
    s.charge = s.weapon.charge
    assert.ok(Game.strike(s).length)
  }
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
  assert.deepEqual([fire(), fire('volley'), fire('rail')], [[1,0,0,0], [2,2,2,0], [44,0,0,0]])
})

test('the Regent summons visible escorts that warn before they jump', () => {
  const s = testFleet(20,'regent')
  advance(s,900)
  const regent = s.enemies[0], before = s.waveTotal
  for (let n=0; !regent.barrier && n<100; n++) {
    s.charge = s.weapon.charge
    Game.strike(s,regent)
  }
  const escorts = s.enemies.filter(e => e.type === 'blink')
  assert.deepEqual([escorts.length, s.waveTotal, s.charge], [RULES.enemies.regent.count, before + escorts.length, s.weapon.charge])
  assert.ok(Game.strike(s).some(e => e.kind === 'break'))
  advance(s,48)
  assert.ok(escorts.every(e => e.warp > 0))
  assert.equal(advance(s,60).filter(e => e.kind === 'warp').length, escorts.length)
})
