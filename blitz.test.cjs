const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Blitz = require('./blitz.js')

test('a day and a shared code reproduce the same fleet and reject malformed codes', () => {
  const id = Blitz.daily(new Date('2026-12-19T00:01:00Z'))
  assert.equal(Blitz.daily(new Date('2026-12-19T23:59:59Z')), id)
  const tomorrow = Blitz.daily(new Date('2026-12-20T00:00:00Z'))
  assert.notEqual(id, tomorrow)
  assert.deepEqual(Blitz.read(Blitz.hash(id,4510)), { id, target:4510 })
  assert.deepEqual(Blitz.read(Blitz.hash(id)), { id, target:0 })
  assert.deepEqual(Blitz.mission(id),Blitz.mission(Blitz.read(Blitz.hash(id)).id))
  assert.notEqual(Blitz.mission(id).sector,Blitz.mission(tomorrow).sector)
  for (const invalid of ['','#blitz=029400','#blitz=100000.999999','#remix=vega.500.20.12']) {
    assert.equal(Blitz.read(invalid),null)
  }
})

test('a chain rewards consecutive hits up to 5x and breaks on a leak or long gap', () => {
  const sprint = Blitz.mission(120000)
  for (let i=0;i<6;i++) {
    Blitz.elapse(sprint,.5)
    Blitz.kill(sprint)
  }
  assert.deepEqual([sprint.score,sprint.multiplier,sprint.bestChain],[200,5,6])
  Blitz.elapse(sprint,2)
  assert.equal(sprint.multiplier,1)
  Blitz.kill(sprint)
  assert.equal(sprint.score,210)
  Blitz.breakChain(sprint)
  Blitz.kill(sprint)
  assert.deepEqual([sprint.score,sprint.bestChain],[220,6])
})

test('Blitz kits change the actual weapons until launch without changing the campaign', () => {
  const s = Game.blitz(120000)
  const before = Game.newGame()
  assert.equal(Game.offer(s),null)
  Game.build(s,2,'cannon')
  assert.equal(Game.kit(s,'frost'),true)
  assert.ok(Game.stats(s.towers[2],s).slow)
  assert.equal(Game.kit(s,'orbit'),true)
  assert.equal(Game.stats(s.towers[2],s).slow,undefined)
  assert.ok(s.weapon.charge < RULES.strike.charge && s.weapon.radius > RULES.strike.radius)
  const setup = structuredClone(s)
  assert.equal(Game.kit(s,'no-such-kit'),false)
  assert.equal(Game.start(s,true),false)
  assert.deepEqual(s,setup)
  assert.equal(Game.start(s),true)
  assert.equal(Game.kit(s,'frost'),false)
  assert.equal(Game.kit(before,'orbit'),false)
})

test('an undefended Blitz loses and well-timed strikes earn extra points on a win', () => {
  const lost = Game.blitz(120000)
  Game.start(lost)
  for (let i=0;lost.phase==='running'&&i<6000;i++) Game.tick(lost,1/60)
  assert.deepEqual([lost.phase,lost.blitz.score,Game.continueEndless(lost)],['lost',0,false])

  function defense(active) {
    const s = Game.blitz(120000)
    for (const pad of [0,2,5]) {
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
  const passive = defense(false), active = defense(true)
  assert.deepEqual([passive.phase,active.phase,Game.continueEndless(active)],['won','won',false])
  assert.ok(active.blitz.score > passive.blitz.score && active.blitz.strikePoints > 0 && passive.blitz.strikePoints === 0)
  assert.ok(active.blitz.score >= active.pops * 10 + active.lives * Blitz.perShield)
})
