const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Blitz = require('./blitz.js')

test('a day and a shared code reproduce the same fleet and starting budget', () => {
  const id = Blitz.daily(new Date('2026-12-19T00:01:00Z'))
  assert.equal(Blitz.daily(new Date('2026-12-19T23:59:59Z')), id)
  const tomorrow = Blitz.daily(new Date('2026-12-20T00:00:00Z'))
  assert.notEqual(id, tomorrow)
  assert.deepEqual(Blitz.read(Blitz.hash(id,4510)), { id, target:4510 })
  assert.deepEqual(Blitz.read(Blitz.hash(id)), { id, target:0 })
  assert.deepEqual(Blitz.mission(id),Blitz.mission(Blitz.read(Blitz.hash(id)).id))
  assert.notEqual(Blitz.mission(id).sector,Blitz.mission(tomorrow).sector)
  for (const invalid of ['','#blitz=029400','#blitz=100000.-1','#blitz=100000.1x',
    '#blitz=100000.999999','#blitz=toString','#remix=vega.500.20.12']) {
    assert.equal(Blitz.read(invalid),null)
  }
})

test('a chain rewards consecutive hits and breaks on a leak or a long gap', () => {
  const sprint = Blitz.mission(120000)
  for (let i=0;i<6;i++) {
    Blitz.elapse(sprint,.5)
    Blitz.kill(sprint)
  }
  assert.equal(sprint.score,200)
  assert.equal(sprint.multiplier,5)
  assert.equal(sprint.bestChain,6)
  Blitz.elapse(sprint,2)
  assert.equal(sprint.multiplier,1)
  Blitz.kill(sprint)
  assert.equal(sprint.score,210)
  Blitz.breakChain(sprint)
  Blitz.kill(sprint)
  assert.equal(sprint.score,220)
  assert.equal(sprint.bestChain,6)
})

test('Blitz kits change the actual weapons until launch without changing the campaign', () => {
  const s = Game.blitz(120000)
  const before = Game.newGame()
  assert.equal(s.gold,s.blitz.budget)
  assert.equal(s.lives,20)
  assert.equal(Game.offer(s),null)
  Game.build(s,2,'cannon')
  assert.equal(Game.kit(s,'frost'),true)
  assert.ok(Game.stats(s.towers[2],s).slow)
  assert.equal(Game.kit(s,'orbit'),true)
  assert.equal(Game.stats(s.towers[2],s).slow,undefined)
  assert.ok(s.weapon.charge < RULES.strike.charge)
  assert.ok(s.weapon.radius > RULES.strike.radius)
  const setup = structuredClone(s)
  assert.equal(Game.kit(s,'no-such-kit'),false)
  assert.equal(Game.start(s,true),false)
  assert.deepEqual(s,setup)
  assert.equal(Game.start(s),true)
  assert.equal(s.waveTotal,s.blitz.fleet.reduce((total,group) => total+group.count,0))
  assert.equal(Game.kit(s,'frost'),false)
  assert.equal(Game.kit(before,'orbit'),false)
  assert.deepEqual(Game.newGame(),before)
})

test('an undefended Blitz loses, ends after its one wave and never awards a survival bonus', () => {
  const s=Game.blitz(120000)
  Game.start(s)
  for(let i=0;s.phase==='running'&&i<6000;i++) Game.tick(s,1/60)
  assert.equal(s.phase,'lost')
  assert.equal(s.blitz.score,0)
  assert.equal(Game.continueEndless(s),false)
})

function defense(id,active) {
  const s = Game.blitz(id)
  const sites = { vega:[0,2,5], bloom:[1,5,7], ember:[0,5,1] }[s.sector]
  for (const pad of sites) {
    assert.ok(Game.build(s,pad,'dart'))
    while (Game.upgrade(s,pad)) continue
  }
  Game.start(s)
  for (let frame = 0; frame < 6000 && s.phase === 'running'; frame++) {
    Game.tick(s,1/60)
    if (!active || frame%12) continue
    const target = Game.strikeTarget(s)
    if (target && (target.type === 'boss' || target.remaining < 220 || Game.strikeTargets(s).length > 3)) {
      Game.strike(s)
    }
  }
  return s
}

test('well-timed strikes earn extra points on the same course', () => {
  const passive = defense(120000,false)
  const active = defense(120000,true)
  assert.equal(passive.phase,'won')
  assert.equal(active.phase,'won')
  assert.ok(active.blitz.score > passive.blitz.score)
  assert.ok(active.blitz.strikePoints > 0)
  assert.equal(passive.blitz.strikePoints,0)
  assert.equal(Game.continueEndless(active),false)
})

test('each map has a winning Blitz defense, and a score can be reproduced exactly', () => {
  for (const code of [120000,120001,120002]) {
    const s = defense(code,true)
    assert.equal(s.phase,'won')
    assert.equal(s.wave,1)
    assert.equal(s.enemies.length,0)
    assert.equal(s.queue.length,0)
    assert.ok(s.blitz.score >= s.pops * 10 + s.lives * Blitz.perShield)
    assert.equal(defense(code,true).blitz.score,s.blitz.score)
  }
})
